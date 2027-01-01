import { AdminPageSkeleton } from "@/components/ui/loader";

export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-[#F7F9FC]">
      <AdminPageSkeleton />
    </div>
  );
}
