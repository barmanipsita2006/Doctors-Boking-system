import { Skeleton } from "@/components/ui/Skeleton";

/** Skeleton rows in the exact shape of `.doc-table` so nothing jumps on load. */
export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div aria-hidden="true" className="divide-y divide-line">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex items-center gap-4 px-4 py-3.5">
          {Array.from({ length: cols }).map((__, colIndex) => (
            <Skeleton
              key={colIndex}
              className={colIndex === 0 ? "h-4 w-40" : colIndex === cols - 1 ? "ml-auto h-4 w-20" : "h-4 w-24"}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Column header row shared by every console table (mono, uppercase). */
export function TableHead({ columns }: { columns: string[] }) {
  return (
    <thead>
      <tr>
        {columns.map((column) => (
          <th key={column} scope="col">
            {column}
          </th>
        ))}
      </tr>
    </thead>
  );
}
