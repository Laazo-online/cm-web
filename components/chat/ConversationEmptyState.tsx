import Image from "next/image";
import { avatarForHandle } from "@/lib/avatars";

export function ConversationEmptyState({
  heading,
  body,
}: {
  heading: string;
  body: string;
}) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div aria-hidden="true" className="mb-1.5 flex items-center">
        <Image
          src={avatarForHandle("someone-kind")}
          width={68}
          height={68}
          alt=""
          className="rounded-full opacity-[.35]"
        />
        <Image
          src={avatarForHandle("someone-curious")}
          width={84}
          height={84}
          alt=""
          className="relative -mx-3 rounded-full opacity-60"
        />
        <Image
          src={avatarForHandle("someone-witty")}
          width={68}
          height={68}
          alt=""
          className="rounded-full opacity-[.35]"
        />
      </div>
      <h2 className="text-[30px] leading-[36px] tracking-[-0.4px] text-(--text)">
        {heading}
      </h2>
      <p className="max-w-[320px] text-base leading-6 text-(--text-muted)">
        {body}
      </p>
    </div>
  );
}
