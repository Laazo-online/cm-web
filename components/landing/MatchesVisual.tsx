import { HandSwipeLeftIcon } from "@phosphor-icons/react/dist/ssr/HandSwipeLeft";
import { SealCheckIcon } from "@phosphor-icons/react/dist/ssr/SealCheck";
import { UsersThreeIcon } from "@phosphor-icons/react/dist/ssr/UsersThree";
import { Eyebrow } from "./Eyebrow";
import { IconRow } from "./IconRow";
import { InfoCard } from "./InfoCard";

/** The checklist card for the "02 · Guaranteed matches" section. */
export function MatchesVisual() {
  return (
    <InfoCard>
      <Eyebrow className="mb-[6px] block text-[13px] tracking-[0.2em] text-(--period)">
        in the pool
      </Eyebrow>
      <IconRow
        icon={<HandSwipeLeftIcon size={26} className="text-(--smoke)" />}
        tone="muted"
        divider
      >
        no swiping through faces
      </IconRow>
      <IconRow
        icon={<UsersThreeIcon size={26} className="text-(--sand-300)" />}
        tone="default"
        divider
      >
        direct matches from the pool
      </IconRow>
      <IconRow
        icon={
          <SealCheckIcon
            size={26}
            weight="fill"
            className="text-(--accent-text)"
          />
        }
        tone="highlight"
      >
        a match, guaranteed
      </IconRow>
    </InfoCard>
  );
}
