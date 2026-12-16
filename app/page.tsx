import ProgressStepper from "@/components/pipeline/ProgressStepper";
import UploadZone from "@/components/pipeline/UploadZone";

export default function Home() {
  return (
    <>
      <ProgressStepper stage="queued" />
      <UploadZone />
    </>
  );
}
