import { Navigate, Route, Routes } from 'react-router';
import { AppShell } from '@/components/app-shell';
import { ReviewPage } from '@/features/review/review-page';
import { DocumentPage } from '@/features/status/document-page';
import { UploadPage } from '@/features/upload/upload-page';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<UploadPage />} />
        <Route path="documents/:id" element={<DocumentPage />} />
        <Route path="versions/:id" element={<ReviewPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
