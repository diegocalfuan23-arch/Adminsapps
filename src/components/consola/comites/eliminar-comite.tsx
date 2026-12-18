"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { borrarComiteFacilapr } from "@/app/(panel)/facilapr/acciones";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cuando } from "@/components/consola/comites/tiempo";
import type { ComiteDetalle } from "@/lib/comites-consola";

/** Borra el comité entero, sin vuelta atrás: se confirma escribiendo su dirección (o su nombre, si no tiene). */
export function EliminarComite({ c, ahora, onCancelar, onBorrado }: { c: ComiteDetalle | null; ahora: number; onCancelar: () => void; onBorrado: (c: ComiteDetalle) => void }) {
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  // Mientras el diálogo se cierra, sigue mostrando el comité que se estaba borrando.
  const [ultimo, setUltimo] = useState<ComiteDetalle | null>(c);
  if (c && c !== ultimo) {
    setUltimo(c);
    setTexto("");
    setError(null);
  }
  const x = c ?? ultimo;
  if (!x) return null;

  const clave = x.slug ?? x.nombre;
  const ok = texto.trim().toLowerCase() === clave.toLowerCase();
  const datos = x.boletas > 0 || x.socios > 0;

  function borrar() {
    if (!x) return;
    setError(null);
    iniciar(async () => {
      const r = await borrarComiteFacilapr(x.id, texto.trim());
      if (!r.ok) return setError(r.error);
      onBorrado(x);
    });
  }

  return (
    <AlertDialog open={!!c} onOpenChange={(abierto) => !abierto && !pendiente && onCancelar()}>
      <AlertDialogContent className="sm:max-w-[460px]">
        <AlertDialogHeader>
          <span className="mb-1 grid size-11 place-items-center rounded-xl bg-[#fdecef] text-[#c8102e]">
            <Trash2 className="size-5" />
          </span>
          <AlertDialogTitle className="text-[18px] text-deep">Eliminar {x.nombre}</AlertDialogTitle>
          <AlertDialogDescription className="text-[13.5px]">Se borra el comité y todos sus datos. No se puede deshacer.</AlertDialogDescription>
        </AlertDialogHeader>

        <ul className="divide-y divide-[#ebe8f7] rounded-xl border border-[#ebe8f7] bg-muted/50 text-[13px]">
          <li className="flex justify-between px-3.5 py-2">
            <span className="text-muted-foreground">Último ingreso</span>
            <span className="font-semibold">{cuando(x.ingreso, ahora)}</span>
          </li>
          <li className="flex justify-between px-3.5 py-2">
            <span className="text-muted-foreground">Socios cargados</span>
            <span className="font-semibold">{x.socios}</span>
          </li>
          <li className="flex justify-between px-3.5 py-2">
            <span className="text-muted-foreground">Boletas emitidas</span>
            <span className="font-semibold">{x.boletas}</span>
          </li>
        </ul>
        {datos && (
          <p className="flex gap-2 rounded-xl bg-[#fff1d6] px-3.5 py-2.5 text-[12.5px] font-medium text-[#8a5a00]">
            <AlertTriangle className="mt-px size-4 flex-none" />
            Este comité tiene datos. Se pierden para siempre.
          </p>
        )}

        <label className="block text-[13px]">
          Escribe <b className="text-deep">{clave}</b> para confirmar
          <Input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            autoComplete="off"
            disabled={pendiente}
            className="mt-1.5"
            onKeyDown={(e) => {
              if (e.key === "Enter" && ok && !pendiente) borrar();
            }}
          />
        </label>
        {error && <p className="rounded-lg bg-[#fdecef] px-3 py-2 text-[12.5px] font-medium text-[#b3122e]">{error}</p>}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={pendiente} className="h-10 rounded-xl">
            Cancelar
          </AlertDialogCancel>
          <Button disabled={!ok || pendiente} onClick={borrar} className="h-10 rounded-xl bg-[#c8102e] hover:bg-[#a90d27]">
            <Trash2 />
            {pendiente ? "Eliminando…" : "Eliminar comité"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
