import type { PipelineStage } from "@/lib/schema";

const STEPS: { id: number; stage: PipelineStage; label: string; icon: string }[] = [
  { id: 1, stage: "queued", label: "Upload", icon: "1" },
  { id: 2, stage: "parsing", label: "Parse", icon: "2" },
  { id: 3, stage: "enriching", label: "Enrich", icon: "3" },
  { id: 4, stage: "review", label: "Review", icon: "4" },
  { id: 5, stage: "done", label: "Export", icon: "5" },
];

const STAGE_TO_STEP: Record<string, number> = {
  queued: 1,
  parsing: 2,
  classifying: 2,
  ordering: 2,
  enriching: 3,
  auditing: 3,
  review: 4,
  rendering: 5,
  done: 5,
  error: 0,
};

interface ProgressStepperProps {
  stage: PipelineStage;
}

export default function ProgressStepper({ stage }: ProgressStepperProps) {
  const currentStep = STAGE_TO_STEP[stage] ?? 1;

  return (
    <nav aria-label="Conversion progress">
      <ol className="step-list">
        {STEPS.map((step) => {
          const state =
            currentStep > step.id
              ? "done"
              : currentStep === step.id
              ? "active"
              : "pending";

          return (
            <li
              key={step.id}
              className="step-item"
              aria-current={state === "active" ? "step" : undefined}
            >
              <div
                className={`step-circle${
                  state === "active" ? " step-circle--active" : state === "done" ? " step-circle--done" : ""
                }`}
                aria-hidden="true"
              >
                {state === "done" ? "\u2713" : step.icon}
              </div>
              <span
                className={`step-label${
                  state === "active" ? " step-label--active" : state === "done" ? " step-label--done" : ""
                }`}
              >
                {step.label}
                <span className="step-state">
                  {state === "done"
                    ? "Complete"
                    : state === "active"
                    ? "Current step"
                    : "Not started"}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
