"use client";

import React, { useEffect, useState } from "react";
import { History } from "lucide-react";
import {
  Badge,
  EmptyState,
  Skeleton,
  Table,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/Surface";
import { formatDateTimeVi } from "@/lib/utils";

interface AuditLogRow {
  id: string;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/audit-logs")
      .then((r) => r.json())
      .then((d) => setLogs(d.logs || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#303247]">Nhật ký Quản trị (Audit Logs)</h1>
        <p className="mt-1 text-sm text-[#55576A]">
          Theo dõi toàn bộ thay đổi cấu hình, đề thi, chấm điểm và tài khoản.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-80 w-full rounded-2xl" />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="Chưa có nhật ký hoạt động"
        />
      ) : (
        <Table>
          <TableHead>
            <tr>
              <th className="px-4 py-3.5">Thời gian</th>
              <th className="px-4 py-3.5">Người thực hiện</th>
              <th className="px-4 py-3.5">Hành động</th>
              <th className="px-4 py-3.5">Đối tượng</th>
              <th className="px-4 py-3.5">Chi tiết</th>
            </tr>
          </TableHead>
          <tbody className="divide-y divide-[#ECE8F2]">
            {logs.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap text-xs text-[#6E7085] tabular-nums">
                  {formatDateTimeVi(l.created_at)}
                </TableCell>
                <TableCell>
                  <p className="font-semibold text-[#303247]">{l.actor_name || "Hệ thống"}</p>
                  <p className="text-xs text-[#6E7085]">{l.actor_email || ""}</p>
                </TableCell>
                <TableCell>
                  <Badge tone="lavender">{l.action}</Badge>
                </TableCell>
                <TableCell className="text-xs text-[#55576A]">
                  {l.entity_type} {l.entity_id ? `(${l.entity_id.slice(0, 8)}...)` : ""}
                </TableCell>
                <TableCell className="text-xs font-mono-code text-[#6E7085] max-w-xs truncate">
                  {l.metadata ? JSON.stringify(l.metadata) : "—"}
                </TableCell>
              </TableRow>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
