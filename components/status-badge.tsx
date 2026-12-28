// Green "Active" or grey "Inactive" label for washers and accounts.
export function StatusBadge({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${active ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-600"}`}>
      <span className={`h-2 w-2 rounded-full ${active ? "bg-green-600" : "bg-gray-400"}`} aria-hidden="true" />
      {active ? "Active" : "Inactive"}
    </span>
  );
}
