import type { PipelineStage } from "@/lib/schema";

const STEPS: { id: number; stage: PipelineStage; label: string; icon: string }[] = [
  { id: 1, stage: "queued",    label: "Upload",  icon: "⬆" },
  { id: 2, stage: "parsing",   label: "Parse",   icon: "⚙" },
  { id: 3, stage: "enriching", label: "Enrich",  icon: "✦" },
  { id: 4, stage: "review",    label: "Review",  icon: "☑" },
  { id: 5, stage: "done",      label: "Export",  icon: "⬇" },
];

const STAGE_TO_STEP: Record<string, number> = {
  queued:      1,
  parsing:     2,
  classifying: 2,
  ordering:    2,
  enriching:   3,
  auditing:    3,
  review:      4,
  rendering:   5,
  done:        5,
  error:       0,
};

interface ProgressStepperProps {
  stage: PipelineStage;
}

export default function ProgressStepper({ stage }: ProgressStepperProps) {
  const currentStep = STAGE_TO_STEP[stage] ?? 1;

  return (
    <nav aria-label="Conversion progress" style={{ marginBottom: 40 }}>
      <ol
        style={{
          display: "flex",
          justifyContent: "center",
          listStyle: "none",
          margin: 0,
          padding: 0,
        }}
      >
        {STEPS.map((step, i) => {
          const state =
            currentStep > step.id
              ? "done"
              : currentStep === step.id
              ? "active"
              : "pending";
          const isLast = i === STEPS.length - 1;

          return (
            <li
              key={step.id}
              style={{ display: "flex", alignItems: "center", flexShrink: 0 }}
              aria-label={`Step ${step.id}: ${step.label} — ${
                state === "done"
                  ? "complete"
                  : state === "active"
                  ? "current"
                  : "not started"
              }`}
            >
              {/* Bubble + label */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  width: 96,
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    background:
                      state === "done"
                        ? "#6E963B"
                        : state === "active"
                        ? "#00629B"
                        : "#E5E5E5",
                    border: `3px solid ${
                      state === "done"
                        ? "#6E963B"
                        : state === "active"
                        ? "#182B49"
                        : "#ccc"
                    }`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color:
                      state === "pending" ? "#767676" : "#FFFFFF",
                    fontSize: state === "active" ? 18 : 15,
                    fontWeight: "bold",
                    boxShadow:
                      state === "active"
                        ? "0 0 0 4px #FFCD00"
                        : "none",
                    transition: "all 0.3s",
                  }}
                >
                  {state === "done" ? "✓" : step.icon}
                </div>
                <span
                  aria-hidden="true"
                  style={{
                    fontFamily: "'Roboto', sans-serif",
                    fontSize: 11,
                    fontWeight: state === "active" ? 700 : 400,
                    color:
                      state === "active"
                        ? "#182B49"
                        : state === "done"
                        ? "#6E963B"
                        : "#767676",
                    marginTop: 6,
                    textAlign: "center",
                    letterSpacing: 0.4,
                    textTransform: "uppercase",
                  }}
                >
                  {step.label}
                </span>
              </div>

              {/* Connector */}
              {!isLast && (
                <div
                  aria-hidden="true"
                  style={{
                    width: 36,
                    height: 3,
                    marginBottom: 20,
                    background: currentStep > step.id ? "#6E963B" : "#E5E5E5",
                    flexShrink: 0,
                    transition: "background 0.3s",
                  }}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
