-- Contas de usuário e dados de treino, medidas e decisões de carga por usuário.
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "MeasurementType" AS ENUM ('body_weight', 'waist', 'arm');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workouts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "muscle_group" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_exercises" (
    "id" UUID NOT NULL,
    "workout_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "exercise_id" TEXT NOT NULL,
    "planned_sets" INTEGER NOT NULL,
    "target_reps" INTEGER NOT NULL,
    "target_load_kg" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "workout_exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_runs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "workout_id" UUID NOT NULL,
    "workout_name" TEXT NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workout_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "run_exercises" (
    "id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "exercise_id" TEXT NOT NULL,
    "planned_sets" INTEGER NOT NULL,
    "target_reps" INTEGER NOT NULL,
    "target_load_kg" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "run_exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "run_sets" (
    "id" UUID NOT NULL,
    "run_exercise_id" UUID NOT NULL,
    "set_number" INTEGER NOT NULL,
    "reps" INTEGER NOT NULL,
    "load_kg" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "run_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "measurements" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "MeasurementType" NOT NULL,
    "date" DATE NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "measurements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "load_decisions" (
    "user_id" UUID NOT NULL,
    "workout_id" UUID NOT NULL,
    "exercise_id" TEXT NOT NULL,
    "decided_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "load_decisions_pkey" PRIMARY KEY ("user_id","workout_id","exercise_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "workouts_user_id_idx" ON "workouts"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "workout_exercises_workout_id_position_key" ON "workout_exercises"("workout_id", "position");

-- CreateIndex
CREATE INDEX "workout_runs_user_id_started_at_idx" ON "workout_runs"("user_id", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "run_exercises_run_id_position_key" ON "run_exercises"("run_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "run_sets_run_exercise_id_set_number_key" ON "run_sets"("run_exercise_id", "set_number");

-- CreateIndex
CREATE INDEX "measurements_user_id_type_date_idx" ON "measurements"("user_id", "type", "date");

-- AddForeignKey
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_workout_id_fkey" FOREIGN KEY ("workout_id") REFERENCES "workouts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_runs" ADD CONSTRAINT "workout_runs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_exercises" ADD CONSTRAINT "run_exercises_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "workout_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_sets" ADD CONSTRAINT "run_sets_run_exercise_id_fkey" FOREIGN KEY ("run_exercise_id") REFERENCES "run_exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "measurements" ADD CONSTRAINT "measurements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "load_decisions" ADD CONSTRAINT "load_decisions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

