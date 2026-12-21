export default function Loading() {
  return (
    <>
      <style>{`
        @keyframes civic-loading-bar {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(400%); }
        }
      `}</style>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[10000] h-1 overflow-hidden"
      >
        <div
          className="h-full w-1/4 bg-[#16a34a]"
          style={{ animation: "civic-loading-bar 1.1s ease-in-out infinite" }}
        />
      </div>
    </>
  );
}
