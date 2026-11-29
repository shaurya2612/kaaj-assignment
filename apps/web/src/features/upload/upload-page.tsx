import { RecentUploads } from './recent-uploads';
import { UploadForm } from './upload-form';

export function UploadPage() {
  return (
    <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-20">
      <div className="max-w-xl">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-[2.5rem] sm:leading-[1.1]">Add a lender policy</h1>
        <p className="mt-4 max-w-[52ch] text-base text-muted-foreground text-pretty">
          Upload a lender’s credit guide. It’s turned into a list of policy rules, each linked to the sentence it came from. Nothing
          is used to match applicants until you’ve checked it and published it.
        </p>
        <div className="mt-10">
          <UploadForm />
        </div>
      </div>
      <RecentUploads />
    </div>
  );
}
