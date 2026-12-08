/// <reference types="@testing-library/jest-dom/vitest" />
import * as matchers from "@testing-library/jest-dom/matchers";
import { cleanup } from "@testing-library/react";
import { afterEach, expect } from "vitest";

// Registra os matchers do jest-dom no `expect` desta instância do Vitest. O atalho
// "@testing-library/jest-dom/vitest" importa o vitest por conta própria e, no Vitest 5,
// pode receber outra instância: os matchers somem ("Invalid Chai property").
// Os tipos do pacote (export =) incluem um `default` que não existe em tempo de execução.
expect.extend(matchers as unknown as Parameters<typeof expect.extend>[0]);

afterEach(() => {
  cleanup();
});
