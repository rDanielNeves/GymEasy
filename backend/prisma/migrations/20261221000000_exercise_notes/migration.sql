-- Anotações da pessoa por exercício. Só cria uma tabela; nenhum dado existente muda.

-- CreateTable
CREATE TABLE "exercise_notes" (
    "user_id" UUID NOT NULL,
    "exercise_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exercise_notes_pkey" PRIMARY KEY ("user_id","exercise_id")
);

-- AddForeignKey
ALTER TABLE "exercise_notes" ADD CONSTRAINT "exercise_notes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Fecha a tabela para a API automática do Supabase: só o nosso servidor (dono dela) acessa.
ALTER TABLE "exercise_notes" ENABLE ROW LEVEL SECURITY;
