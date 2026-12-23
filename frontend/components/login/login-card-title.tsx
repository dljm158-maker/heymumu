export function LoginCardTitle({ title, description }: { title: string; description: string }) {
  return (
    <header className="mb-6 text-center">
      <h1 className="text-[22px] font-[650] tracking-[-0.035em]" id="login-title">
        {title}
      </h1>
      <p className="mt-2 text-[14px] leading-normal text-[#737373] dark:text-[#a3a7ba]">{description}</p>
    </header>
  );
}
