import { UploadForm } from "./upload-form";

export default function Home() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        Turn bug screenshots into a Jira ticket
      </h1>
      <p className="mt-2 text-muted">
        Add up to five screenshots of the bug. BugLink writes the description, steps and
        acceptance criteria, and lists anything it could not tell from the images.
      </p>
      <UploadForm />
    </>
  );
}
