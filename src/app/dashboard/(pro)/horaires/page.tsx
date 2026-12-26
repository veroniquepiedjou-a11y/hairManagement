'use client';
import ScheduleEditor from "@/components/schedule-editor";
import { useMembership } from "@/components/salon-context";

export default function Hours() {
  const { employee_id } = useMembership();
  return <section className="panel space-y-3"><h1 className="text-3xl font-bold">Mes horaires</h1><ScheduleEditor employeeId={employee_id} /></section>;
}
