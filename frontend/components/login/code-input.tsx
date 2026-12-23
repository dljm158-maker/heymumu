import { cn } from "@/lib/utils";

// 번호 입력 칸. 보이는 칸은 그림이고, 실제 입력은 그 위에 겹친 투명한 입력칸 하나가 받는다.
// 그래서 붙여 넣기, 지우기, 휴대폰의 번호 자동 채우기가 보통 입력칸처럼 된다.
export function CodeInput({
  id,
  length,
  value,
  readOnly,
  onChange,
}: {
  id: string;
  length: number;
  value: string;
  readOnly: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="group relative">
      <input
        autoComplete="one-time-code"
        autoFocus
        className="absolute inset-0 z-[1] size-full cursor-text text-[16px] opacity-0"
        id={id}
        inputMode="numeric"
        name="code"
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, length))}
        pattern="[0-9]*"
        readOnly={readOnly}
        type="text"
        value={value}
      />
      <div aria-hidden="true" className="flex gap-2 max-[480px]:gap-1.5" data-code-boxes>
        {Array.from({ length }, (_, index) => (
          <span
            className={cn(
              "grid h-12 min-w-0 flex-1 place-items-center rounded-[7px] border border-[#dedede] bg-white text-[20px] font-[650] tabular-nums dark:border-[#4a4e66] dark:bg-[#15161f]",
              index === Math.min(value.length, length - 1) &&
                "group-focus-within:border-[#171717] group-focus-within:ring-[3px] group-focus-within:ring-[rgb(23_23_23/9%)] dark:group-focus-within:border-[#e6e7ee]",
            )}
            key={index}
          >
            {value[index] ?? ""}
          </span>
        ))}
      </div>
    </div>
  );
}
