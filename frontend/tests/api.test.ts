import { describe, expect, it, vi } from "vitest";
import { ApiError, createApi } from "../src/api.js";

function respond(status: number, body?: unknown) {
  return vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(body === undefined ? null : JSON.stringify(body), { status }));
}

describe("cliente da API", () => {
  it("envia JSON para o caminho certo e devolve a resposta", async () => {
    const fetchFn = respond(201, { id: "u-1", name: "Ana", email: "ana@exemplo.com" });
    const user = await createApi(fetchFn).register("Ana", "ana@exemplo.com", "senha-forte");

    expect(user.name).toBe("Ana");
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe("/api/auth/register");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({
      name: "Ana",
      email: "ana@exemplo.com",
      password: "senha-forte",
    });
  });

  it("salva o treino com PUT no id, sem repetir o id no corpo", async () => {
    const fetchFn = respond(204);
    await createApi(fetchFn).saveWorkout({
      id: "w-1",
      name: "Treino A",
      muscleGroup: "Peito",
      exercises: [],
    });
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe("/api/workouts/w-1");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(init?.body as string)).toEqual({
      name: "Treino A",
      muscleGroup: "Peito",
      exercises: [],
    });
  });

  it("transforma a mensagem de erro do servidor em ApiError", async () => {
    const api = createApi(respond(409, { error: "este e-mail já tem cadastro" }));
    await expect(api.register("Ana", "ana@exemplo.com", "senha-forte")).rejects.toEqual(
      new ApiError("este e-mail já tem cadastro", 409),
    );
  });

  it("me() devolve null quando não há sessão", async () => {
    expect(await createApi(respond(401, { error: "faça login" })).me()).toBeNull();
  });

  it("avisa quando não há conexão", async () => {
    const api = createApi(vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline")));
    await expect(api.loadData()).rejects.toMatchObject({ status: 0 });
  });
});
