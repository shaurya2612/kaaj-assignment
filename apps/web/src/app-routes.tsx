import { Navigate, Route, Routes } from 'react-router';
import { BusinessShell, LenderShell } from '@/components/app-shell';
import { ApplicationPage } from '@/features/businesses/application-page';
import { BusinessDetailPage } from '@/features/businesses/business-detail-page';
import { BusinessesPage } from '@/features/businesses/businesses-page';
import { EditApplicationPage } from '@/features/businesses/edit-application-page';
import { EditBusinessPage } from '@/features/businesses/edit-business-page';
import { NewApplicationPage } from '@/features/businesses/new-application-page';
import { NewBusinessPage } from '@/features/businesses/new-business-page';
import { LandingPage } from '@/features/landing/landing-page';
import { LenderPage } from '@/features/lenders/lender-page';
import { LendersPage } from '@/features/lenders/lenders-page';
import { ReviewPage } from '@/features/review/review-page';
import { DocumentPage } from '@/features/status/document-page';
import { UploadPage } from '@/features/upload/upload-page';
import { HOME_PATH } from '@/lib/paths';

export function AppRoutes() {
  return (
    <Routes>
      <Route path={HOME_PATH} element={<LandingPage />} />
      <Route path="lenders" element={<LenderShell />}>
        <Route index element={<LendersPage />} />
        <Route path="upload" element={<UploadPage />} />
        <Route path="uploads/:id" element={<DocumentPage />} />
        <Route path="versions/:id" element={<ReviewPage />} />
        <Route path="versions/:id/publish" element={<ReviewPage publishing />} />
        <Route path=":id" element={<LenderPage />} />
      </Route>
      <Route path="businesses" element={<BusinessShell />}>
        <Route index element={<BusinessesPage />} />
        <Route path="new" element={<NewBusinessPage />} />
        <Route path=":id" element={<BusinessDetailPage />} />
        <Route path=":id/edit" element={<EditBusinessPage />} />
        <Route path=":id/applications/new" element={<NewApplicationPage />} />
        <Route path=":id/applications/:appId" element={<ApplicationPage />} />
        <Route path=":id/applications/:appId/edit" element={<EditApplicationPage />} />
      </Route>
      <Route path="*" element={<Navigate to={HOME_PATH} replace />} />
    </Routes>
  );
}
