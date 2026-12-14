import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { ContactDialog } from "@/components/site/contact-dialog";
import { PAGE_GUTTER } from "@/components/site/page-container";

type ToolLink = { name: string; href: string; icon: string };
type ToolGroup = { title: string; links: ToolLink[] };

// 푸터 링크 묶음. 새 묶음은 이 목록 끝에, 새 링크는 각 묶음의 links 끝에 추가한다.
const TOOL_GROUPS: ToolGroup[] = [
  {
    title: "학습",
    links: [
      { name: "VS Code", href: "https://code.visualstudio.com/", icon: "/learn/vscode.png" },
      { name: "Evernote", href: "https://evernote.com/", icon: "/learn/evernote.svg" },
      { name: "Notion", href: "https://www.notion.com/", icon: "/learn/notion.svg" },
      { name: "CLASS101", href: "https://class101.net/", icon: "/learn/class101.png" },
    ],
  },
  {
    title: "개발 도구",
    links: [
      { name: "GitHub", href: "https://github.com/", icon: "/dev/github.svg" },
      { name: "Cloudflare", href: "https://www.cloudflare.com/", icon: "/dev/cloudflare.svg" },
      { name: "Vercel", href: "https://vercel.com/", icon: "/dev/vercel.svg" },
      { name: "Next.js", href: "https://nextjs.org/", icon: "/dev/nextjs.svg" },
      { name: "Neon", href: "https://neon.com/", icon: "/dev/neon.png" },
      { name: "Docker", href: "https://www.docker.com/", icon: "/dev/docker.svg" },
      { name: "Kubernetes", href: "https://kubernetes.io/", icon: "/dev/kubernetes.svg" },
      { name: "AWS", href: "https://aws.amazon.com/", icon: "/dev/aws.png" },
    ],
  },
  {
    title: "AI 도구",
    links: [
      { name: "ChatGPT", href: "https://chatgpt.com/", icon: "/ai/chatgpt.png" },
      { name: "Claude", href: "https://claude.ai/", icon: "/ai/claude.svg" },
      { name: "Gemini", href: "https://gemini.google.com/", icon: "/ai/gemini.png" },
      { name: "Grok", href: "https://grok.com/", icon: "/ai/grok.png" },
      { name: "Hugging Face", href: "https://huggingface.co/", icon: "/ai/huggingface.svg" },
      { name: "Higgsfield", href: "https://higgsfield.ai/", icon: "/ai/higgsfield.png" },
      { name: "Ollama", href: "https://ollama.com/", icon: "/ai/ollama.png" },
    ],
  },
];

const SOCIAL_LINKS: { label: string; href: string; icon: ReactNode }[] = [
  {
    label: "YouTube",
    href: "https://www.youtube.com/@meetmooai",
    icon: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="4" />
        <path d="m10 9 5 3-5 3z" />
      </>
    ),
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/meetmooai/?hl=ko",
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <path d="M17.5 6.5h.01" />
      </>
    ),
  },
  {
    label: "Threads",
    href: "https://www.threads.com/@meetmooai",
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
      </>
    ),
  },
  {
    label: "X",
    href: "https://x.com/dlwjdan158",
    icon: <path d="M4 4l16 16M20 4 4 20" />,
  },
];

// 소셜·메일 아이콘 공통 모양: 36px 정사각형, 22px 선 아이콘
const socialButtonClass =
  "grid size-9 place-items-center rounded-lg text-[#5b6763] hover:bg-muted hover:text-foreground focus-visible:outline-3 focus-visible:outline-[#0b5cab] dark:text-muted-foreground [&_svg]:size-[22px] [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:stroke-2 [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round]";

function LineIcon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

// 푸터는 본문과 구분되도록 카드 색(--card: 다크 #1e2030, 라이트 #fafafa)과 위쪽 경계선을 쓴다.
export function SiteFooter() {
  return (
    <footer
      className={cn(
        "mt-auto grid grid-cols-[minmax(220px,1.6fr)_repeat(3,minmax(140px,1fr))] gap-x-10 gap-y-10 border-t border-border bg-card pt-14 pb-16 text-[#242424] dark:text-foreground max-[900px]:grid-cols-3 max-[480px]:grid-cols-2 max-[480px]:px-4",
        PAGE_GUTTER,
      )}
    >
      <div className="flex flex-col items-start gap-6 max-[900px]:col-span-full">
        <Link
          className="flex items-center gap-3 rounded-lg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0b5cab]"
          href="/"
        >
          <Image alt="" className="h-auto w-11" height={352} src="/logo/logo-mark.png" width={387} />
          <span className="font-brand text-[22px] leading-none font-bold tracking-[-0.01em]">
            Hey, MUMU
          </span>
        </Link>

        <ul className="-ml-2 flex items-center gap-1">
          {SOCIAL_LINKS.map((item) => (
            <li key={item.label}>
              <a
                aria-label={item.label}
                className={socialButtonClass}
                href={item.href}
                rel="noopener noreferrer"
                target="_blank"
                title={item.label}
              >
                <LineIcon>{item.icon}</LineIcon>
              </a>
            </li>
          ))}
          <li>
            <ContactDialog
              trigger={
                <button
                  aria-label="메일 보내기"
                  className={socialButtonClass}
                  title="메일 보내기"
                  type="button"
                />
              }
            >
              <LineIcon>
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m22 7-10 6L2 7" />
              </LineIcon>
            </ContactDialog>
          </li>
        </ul>

        <p className="text-[13px] text-[#5b6763] dark:text-muted-foreground">© Hey, MUMU</p>
      </div>

      {TOOL_GROUPS.map((group) => (
        <nav aria-label={group.title} key={group.title}>
          <h2 className="mb-4 text-[14px] font-bold">{group.title}</h2>
          <ul className="flex flex-col gap-3.5">
            {group.links.map((tool) => (
              <li key={tool.name}>
                <a
                  className="flex items-center gap-2.5 rounded-md text-[14px] text-[#5b6763] hover:text-foreground focus-visible:outline-3 focus-visible:outline-[#0b5cab] dark:text-muted-foreground dark:hover:text-foreground"
                  href={tool.href}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <Image
                    alt=""
                    className="size-[22px] flex-none rounded-[5px] object-contain dark:bg-white dark:p-0.5"
                    height={22}
                    src={tool.icon}
                    width={22}
                  />
                  {tool.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </footer>
  );
}
