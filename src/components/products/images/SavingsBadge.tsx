/** "2.1 MB → 148 KB" over a just-uploaded picture (the saving from automatic optimising). */
export default function SavingsBadge({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <span
      role="status"
      title="Size before and after optimising"
      className="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-xs text-white"
    >
      {text}
    </span>
  );
}
