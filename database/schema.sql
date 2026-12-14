


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE OR REPLACE FUNCTION "public"."check_registration"("p_email" "text", "p_username" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
BEGIN
    RETURN jsonb_build_object(
        'email_exists',
        EXISTS (
            SELECT 1
            FROM auth.users
            WHERE LOWER(email) = LOWER(TRIM(p_email))
        ),
        'username_exists',
        EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE LOWER(username) = LOWER(TRIM(p_username))
        )
    );
END;
$$;


ALTER FUNCTION "public"."check_registration"("p_email" "text", "p_username" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
BEGIN
    INSERT INTO public.profiles (
        id,
        full_name,
        username
    )
    VALUES (
        NEW.id,
        NEW.raw_user_meta_data ->> 'full_name',
        LOWER(
            TRIM(NEW.raw_user_meta_data ->> 'username')
        )
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."save_energy_simulation"("p_simulation" "jsonb", "p_results" "jsonb") RETURNS "uuid"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
DECLARE
    v_simulation_id uuid;
BEGIN
    IF auth.uid() IS NULL OR NOT EXISTS (
        SELECT 1
        FROM public.households
        WHERE id = (p_simulation->>'household_id')::uuid
        AND user_id = auth.uid()
    ) THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    IF jsonb_typeof(p_results) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'Invalid hourly results';
    END IF;

    IF jsonb_array_length(p_results) <> 24 THEN
        RAISE EXCEPTION 'Expected 24 hourly results';
    END IF;

    INSERT INTO public.simulations (
        household_id,
        name,
        duration_hours,
        total_energy_kwh,
        total_cost,
        peak_load_w,
        has_overload,
        input_snapshot
    )
    VALUES (
        (p_simulation->>'household_id')::uuid,
        p_simulation->>'name',
        (p_simulation->>'duration_hours')::integer,
        (p_simulation->>'total_energy_kwh')::numeric,
        (p_simulation->>'total_cost')::numeric,
        (p_simulation->>'peak_load_w')::numeric,
        (p_simulation->>'has_overload')::boolean,
        p_simulation->'input_snapshot'
    )
    RETURNING id INTO v_simulation_id;

    INSERT INTO public.simulation_results (
        simulation_id,
        hour_index,
        load_w,
        energy_kwh,
        battery_charge_percent,
        solar_generation_w,
        grid_available,
        overload,
        cost
    )
    SELECT
        v_simulation_id,
        r.hour_index,
        r.load_w,
        r.energy_kwh,
        r.battery_charge_percent,
        r.solar_generation_w,
        r.grid_available,
        r.overload,
        r.cost
    FROM jsonb_to_recordset(p_results) AS r(
        hour_index integer,
        load_w numeric,
        energy_kwh numeric,
        battery_charge_percent numeric,
        solar_generation_w numeric,
        grid_available boolean,
        overload boolean,
        cost numeric
    );

    RETURN v_simulation_id;
END;
$$;


ALTER FUNCTION "public"."save_energy_simulation"("p_simulation" "jsonb", "p_results" "jsonb") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."backup_systems" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "household_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "system_type" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."backup_systems" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."batteries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "backup_system_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "battery_type" "text",
    "capacity_wh" numeric NOT NULL,
    "voltage_v" numeric,
    "depth_of_discharge" numeric DEFAULT 0.8,
    "state_of_health" numeric DEFAULT 1,
    "initial_charge" numeric DEFAULT 1,
    CONSTRAINT "batteries_capacity_wh_check" CHECK (("capacity_wh" > (0)::numeric)),
    CONSTRAINT "batteries_depth_of_discharge_check" CHECK ((("depth_of_discharge" > (0)::numeric) AND ("depth_of_discharge" <= (1)::numeric))),
    CONSTRAINT "batteries_initial_charge_check" CHECK ((("initial_charge" >= (0)::numeric) AND ("initial_charge" <= (1)::numeric))),
    CONSTRAINT "batteries_state_of_health_check" CHECK ((("state_of_health" >= (0)::numeric) AND ("state_of_health" <= (1)::numeric))),
    CONSTRAINT "batteries_voltage_v_check" CHECK (("voltage_v" > (0)::numeric))
);


ALTER TABLE "public"."batteries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."devices" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "household_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "category" "text",
    "power_w" numeric NOT NULL,
    "startup_power_w" numeric,
    "quantity" integer DEFAULT 1,
    "priority" integer DEFAULT 3,
    "is_active" boolean DEFAULT true,
    "hours_per_day" numeric DEFAULT 0 NOT NULL,
    CONSTRAINT "devices_hours_per_day_check" CHECK ((("hours_per_day" >= (0)::numeric) AND ("hours_per_day" <= (24)::numeric))),
    CONSTRAINT "devices_power_w_check" CHECK (("power_w" > (0)::numeric)),
    CONSTRAINT "devices_priority_check" CHECK ((("priority" >= 1) AND ("priority" <= 5))),
    CONSTRAINT "devices_quantity_check" CHECK (("quantity" > 0)),
    CONSTRAINT "devices_startup_power_w_check" CHECK (("startup_power_w" >= (0)::numeric))
);


ALTER TABLE "public"."devices" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."households" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "address" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."households" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."inverters" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "backup_system_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "rated_power_w" numeric NOT NULL,
    "peak_power_w" numeric,
    "efficiency" numeric DEFAULT 0.9,
    CONSTRAINT "inverters_check" CHECK (("peak_power_w" >= "rated_power_w")),
    CONSTRAINT "inverters_efficiency_check" CHECK ((("efficiency" > (0)::numeric) AND ("efficiency" <= (1)::numeric))),
    CONSTRAINT "inverters_rated_power_w_check" CHECK (("rated_power_w" > (0)::numeric))
);


ALTER TABLE "public"."inverters" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."outages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "household_id" "uuid" NOT NULL,
    "start_at" timestamp with time zone NOT NULL,
    "end_at" timestamp with time zone NOT NULL,
    "description" "text",
    CONSTRAINT "outages_check" CHECK (("end_at" > "start_at"))
);


ALTER TABLE "public"."outages" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "full_name" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "username" "text" NOT NULL,
    CONSTRAINT "profiles_username_format" CHECK (("username" ~ '^[a-zA-Z0-9_]{3,30}$'::"text"))
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."schedules" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "device_id" "uuid" NOT NULL,
    "day_of_week" integer,
    "start_time" time without time zone NOT NULL,
    "end_time" time without time zone NOT NULL,
    "is_flexible" boolean DEFAULT false,
    CONSTRAINT "schedules_check" CHECK (("start_time" <> "end_time")),
    CONSTRAINT "schedules_day_of_week_check" CHECK ((("day_of_week" >= 1) AND ("day_of_week" <= 7)))
);


ALTER TABLE "public"."schedules" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."simulation_results" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "simulation_id" "uuid" NOT NULL,
    "hour_index" integer NOT NULL,
    "load_w" numeric NOT NULL,
    "energy_kwh" numeric,
    "battery_charge_percent" numeric,
    "solar_generation_w" numeric,
    "grid_available" boolean DEFAULT true,
    "overload" boolean DEFAULT false,
    "cost" numeric,
    CONSTRAINT "simulation_results_battery_charge_percent_check" CHECK ((("battery_charge_percent" >= (0)::numeric) AND ("battery_charge_percent" <= (100)::numeric))),
    CONSTRAINT "simulation_results_energy_kwh_check" CHECK (("energy_kwh" >= (0)::numeric)),
    CONSTRAINT "simulation_results_hour_index_check" CHECK (("hour_index" >= 0)),
    CONSTRAINT "simulation_results_load_w_check" CHECK (("load_w" >= (0)::numeric))
);


ALTER TABLE "public"."simulation_results" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."simulations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "household_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "duration_hours" integer DEFAULT 24,
    "total_energy_kwh" numeric,
    "total_cost" numeric,
    "autonomy_hours" numeric,
    "peak_load_w" numeric,
    "has_overload" boolean DEFAULT false,
    "input_snapshot" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "simulations_duration_hours_check" CHECK (("duration_hours" > 0))
);


ALTER TABLE "public"."simulations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."solar_panels" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "backup_system_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "power_w" numeric NOT NULL,
    "quantity" integer DEFAULT 1,
    "efficiency" numeric DEFAULT 0.85,
    CONSTRAINT "solar_panels_efficiency_check" CHECK ((("efficiency" > (0)::numeric) AND ("efficiency" <= (1)::numeric))),
    CONSTRAINT "solar_panels_power_w_check" CHECK (("power_w" > (0)::numeric)),
    CONSTRAINT "solar_panels_quantity_check" CHECK (("quantity" > 0))
);


ALTER TABLE "public"."solar_panels" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tariffs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "household_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "day_rate" numeric NOT NULL,
    "night_rate" numeric NOT NULL,
    "night_start" time without time zone DEFAULT '23:00:00'::time without time zone,
    "night_end" time without time zone DEFAULT '07:00:00'::time without time zone,
    "currency" "text" DEFAULT 'UAH'::"text",
    CONSTRAINT "tariffs_day_rate_check" CHECK (("day_rate" >= (0)::numeric)),
    CONSTRAINT "tariffs_night_rate_check" CHECK (("night_rate" >= (0)::numeric))
);


ALTER TABLE "public"."tariffs" OWNER TO "postgres";


ALTER TABLE ONLY "public"."backup_systems"
    ADD CONSTRAINT "backup_systems_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."batteries"
    ADD CONSTRAINT "batteries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."devices"
    ADD CONSTRAINT "devices_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."households"
    ADD CONSTRAINT "households_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."inverters"
    ADD CONSTRAINT "inverters_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."outages"
    ADD CONSTRAINT "outages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."schedules"
    ADD CONSTRAINT "schedules_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."simulation_results"
    ADD CONSTRAINT "simulation_results_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."simulation_results"
    ADD CONSTRAINT "simulation_results_simulation_id_hour_index_key" UNIQUE ("simulation_id", "hour_index");



ALTER TABLE ONLY "public"."simulations"
    ADD CONSTRAINT "simulations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."solar_panels"
    ADD CONSTRAINT "solar_panels_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tariffs"
    ADD CONSTRAINT "tariffs_pkey" PRIMARY KEY ("id");



CREATE UNIQUE INDEX "profiles_username_unique" ON "public"."profiles" USING "btree" ("lower"("username"));



ALTER TABLE ONLY "public"."backup_systems"
    ADD CONSTRAINT "backup_systems_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."batteries"
    ADD CONSTRAINT "batteries_backup_system_id_fkey" FOREIGN KEY ("backup_system_id") REFERENCES "public"."backup_systems"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."devices"
    ADD CONSTRAINT "devices_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."households"
    ADD CONSTRAINT "households_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."inverters"
    ADD CONSTRAINT "inverters_backup_system_id_fkey" FOREIGN KEY ("backup_system_id") REFERENCES "public"."backup_systems"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."outages"
    ADD CONSTRAINT "outages_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."schedules"
    ADD CONSTRAINT "schedules_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."simulation_results"
    ADD CONSTRAINT "simulation_results_simulation_id_fkey" FOREIGN KEY ("simulation_id") REFERENCES "public"."simulations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."simulations"
    ADD CONSTRAINT "simulations_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."solar_panels"
    ADD CONSTRAINT "solar_panels_backup_system_id_fkey" FOREIGN KEY ("backup_system_id") REFERENCES "public"."backup_systems"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tariffs"
    ADD CONSTRAINT "tariffs_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE CASCADE;



ALTER TABLE "public"."backup_systems" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."batteries" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."devices" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."households" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "households_access" ON "public"."households" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



ALTER TABLE "public"."inverters" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."outages" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "owner_access" ON "public"."backup_systems" TO "authenticated" USING (("household_id" IN ( SELECT "households"."id"
   FROM "public"."households"
  WHERE ("households"."user_id" = "auth"."uid"()))));



CREATE POLICY "owner_access" ON "public"."batteries" TO "authenticated" USING (("backup_system_id" IN ( SELECT "backup_systems"."id"
   FROM "public"."backup_systems")));



CREATE POLICY "owner_access" ON "public"."devices" TO "authenticated" USING (("household_id" IN ( SELECT "households"."id"
   FROM "public"."households"
  WHERE ("households"."user_id" = "auth"."uid"()))));



CREATE POLICY "owner_access" ON "public"."inverters" TO "authenticated" USING (("backup_system_id" IN ( SELECT "backup_systems"."id"
   FROM "public"."backup_systems")));



CREATE POLICY "owner_access" ON "public"."outages" TO "authenticated" USING (("household_id" IN ( SELECT "households"."id"
   FROM "public"."households"
  WHERE ("households"."user_id" = "auth"."uid"()))));



CREATE POLICY "owner_access" ON "public"."simulations" TO "authenticated" USING (("household_id" IN ( SELECT "households"."id"
   FROM "public"."households"
  WHERE ("households"."user_id" = "auth"."uid"()))));



CREATE POLICY "owner_access" ON "public"."solar_panels" TO "authenticated" USING (("backup_system_id" IN ( SELECT "backup_systems"."id"
   FROM "public"."backup_systems")));



CREATE POLICY "owner_access" ON "public"."tariffs" TO "authenticated" USING (("household_id" IN ( SELECT "households"."id"
   FROM "public"."households"
  WHERE ("households"."user_id" = "auth"."uid"()))));



ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "profiles_select" ON "public"."profiles" FOR SELECT TO "authenticated" USING (("id" = "auth"."uid"()));



CREATE POLICY "profiles_update" ON "public"."profiles" FOR UPDATE TO "authenticated" USING (("id" = "auth"."uid"())) WITH CHECK (("id" = "auth"."uid"()));



CREATE POLICY "results_access" ON "public"."simulation_results" TO "authenticated" USING (("simulation_id" IN ( SELECT "simulations"."id"
   FROM "public"."simulations")));



ALTER TABLE "public"."schedules" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "schedules_access" ON "public"."schedules" TO "authenticated" USING (("device_id" IN ( SELECT "devices"."id"
   FROM "public"."devices")));



ALTER TABLE "public"."simulation_results" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."simulations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."solar_panels" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."tariffs" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



REVOKE ALL ON FUNCTION "public"."check_registration"("p_email" "text", "p_username" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."check_registration"("p_email" "text", "p_username" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."save_energy_simulation"("p_simulation" "jsonb", "p_results" "jsonb") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."save_energy_simulation"("p_simulation" "jsonb", "p_results" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."save_energy_simulation"("p_simulation" "jsonb", "p_results" "jsonb") TO "service_role";



GRANT ALL ON TABLE "public"."backup_systems" TO "anon";
GRANT ALL ON TABLE "public"."backup_systems" TO "authenticated";
GRANT ALL ON TABLE "public"."backup_systems" TO "service_role";



GRANT ALL ON TABLE "public"."batteries" TO "anon";
GRANT ALL ON TABLE "public"."batteries" TO "authenticated";
GRANT ALL ON TABLE "public"."batteries" TO "service_role";



GRANT ALL ON TABLE "public"."devices" TO "anon";
GRANT ALL ON TABLE "public"."devices" TO "authenticated";
GRANT ALL ON TABLE "public"."devices" TO "service_role";



GRANT ALL ON TABLE "public"."households" TO "anon";
GRANT ALL ON TABLE "public"."households" TO "authenticated";
GRANT ALL ON TABLE "public"."households" TO "service_role";



GRANT ALL ON TABLE "public"."inverters" TO "anon";
GRANT ALL ON TABLE "public"."inverters" TO "authenticated";
GRANT ALL ON TABLE "public"."inverters" TO "service_role";



GRANT ALL ON TABLE "public"."outages" TO "anon";
GRANT ALL ON TABLE "public"."outages" TO "authenticated";
GRANT ALL ON TABLE "public"."outages" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."schedules" TO "anon";
GRANT ALL ON TABLE "public"."schedules" TO "authenticated";
GRANT ALL ON TABLE "public"."schedules" TO "service_role";



GRANT ALL ON TABLE "public"."simulation_results" TO "anon";
GRANT ALL ON TABLE "public"."simulation_results" TO "authenticated";
GRANT ALL ON TABLE "public"."simulation_results" TO "service_role";



GRANT ALL ON TABLE "public"."simulations" TO "anon";
GRANT ALL ON TABLE "public"."simulations" TO "authenticated";
GRANT ALL ON TABLE "public"."simulations" TO "service_role";



GRANT ALL ON TABLE "public"."solar_panels" TO "anon";
GRANT ALL ON TABLE "public"."solar_panels" TO "authenticated";
GRANT ALL ON TABLE "public"."solar_panels" TO "service_role";



GRANT ALL ON TABLE "public"."tariffs" TO "anon";
GRANT ALL ON TABLE "public"."tariffs" TO "authenticated";
GRANT ALL ON TABLE "public"."tariffs" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";







