import { CheckCircleIcon } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { XCircleIcon } from "@phosphor-icons/react/dist/ssr/XCircle";
import { Eyebrow } from "./Eyebrow";
import { IconRow } from "./IconRow";
import { InfoCard } from "./InfoCard";

/** The checklist card for the "03 · Verified students" section. */
export function VerifiedVisual() {
  return (
    <InfoCard tone="solid">
      <Eyebrow className="mb-6 block text-[13px] tracking-[0.2em] text-(--sand-500)">
        verifying · .edu
      </Eyebrow>
      <IconRow
        icon={
          <CheckCircleIcon
            size={26}
            weight="fill"
            className="text-(--sand-500)"
          />
        }
        divider
      >
        university email confirmed
      </IconRow>
      <IconRow
        icon={
          <CheckCircleIcon
            size={26}
            weight="fill"
            className="text-(--sand-500)"
          />
        }
        divider
      >
        enrolled &amp; on campus
      </IconRow>
      <IconRow
        icon={<XCircleIcon size={26} className="text-(--smoke)" />}
        tone="muted"
      >
        no bots. no strangers. no outsiders.
      </IconRow>
    </InfoCard>
  );
}
