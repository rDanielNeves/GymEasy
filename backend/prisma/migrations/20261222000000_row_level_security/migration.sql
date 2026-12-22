-- Fecha as tabelas para a API automática do Supabase (chave pública, papéis anon e
-- authenticated). Com RLS ligado e nenhuma política, esses papéis não leem nem gravam nada.
-- O servidor do app conecta como dono das tabelas e continua com acesso total.
-- Nenhum dado muda.

ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workouts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workout_exercises" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workout_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "run_exercises" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "run_sets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "measurements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "load_decisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "password_resets" ENABLE ROW LEVEL SECURITY;

-- A tabela de controle do Prisma também fica no schema public.
DO $$
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;
