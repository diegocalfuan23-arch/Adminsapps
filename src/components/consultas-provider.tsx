"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * La caché de datos (TanStack Query) de todo el panel. Los datos se consideran frescos por 15 segundos y,
 * pasado ese tiempo, se vuelven a pedir al volver a la pestaña. Cada pantalla que migra la usa con su propia clave.
 */
export function ConsultasProvider({ children }: { children: React.ReactNode }) {
  const [cliente] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: true, retry: 1 } } }));
  return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
}
