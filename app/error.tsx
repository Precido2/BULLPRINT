"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="state error">
      Something went wrong loading this page. <button className="btn btn-ghost" onClick={reset}>Try again</button>
    </div>
  );
}
