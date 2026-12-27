"use client";
// The change log.
import type { AuditRow } from "@/lib/types";
import { Listing, moment, PageHead } from "./parts";

/** Who changed what. Nobody can edit this list. */
export function Audit() {
  return (
    <>
      <PageHead title="Change log" />
      <Listing<AuditRow>
        path="/admin/audit"
        empty="No changes yet."
        head={["Time", "Person", "Change", "What", "ID"]}
        row={(a) => (
          <tr key={a.id}>
            <td className="whitespace-nowrap">{moment(a.created_at)}</td>
            <td className="whitespace-nowrap">{a.actor}</td>
            <td className="whitespace-nowrap">{a.action.replaceAll("_", " ")}</td>
            <td className="whitespace-nowrap">{a.entity.replaceAll("_", " ")}</td>
            <td className="text-sm break-all text-soft">{a.entity_id}</td>
          </tr>
        )}
      />
    </>
  );
}
