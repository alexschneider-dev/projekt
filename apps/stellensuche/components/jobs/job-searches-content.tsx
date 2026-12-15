"use client";

import SectionWrapper from "@/components/ui/page/section-wrapper";
import { JobGroups } from "./job-groups";
import { JobImportControl } from "./job-import-control";


export function JobSearchesContent() {
  return (
    <SectionWrapper>
      <h1>Suchgruppen</h1>
      <div className="space-y-8 pt-4">
        <JobImportControl />
        <JobGroups />
      </div>
    </SectionWrapper>
  );
}
