import { Skel } from "@/components/ui";

export default function Loading() {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading">
      <Skel h={34} w="40%" />
      <Skel h={16} w="65%" />
      <div className="grid g4">{[0, 1, 2, 3].map((i) => <Skel key={i} h={96} r={14} />)}</div>
      <Skel h={280} r={14} />
    </div>
  );
}
