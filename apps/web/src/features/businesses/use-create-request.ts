/** Saves a new loan request: missing profile answers to the business, deal answers to the request, then checks lenders. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import type { Field } from '@/lib/api-types';
import { businessApi } from '@/lib/business-api';
import { businessPaths } from '@/lib/paths';
import { givenAnswers } from './more-questions';
import { businessKeys } from './use-businesses';

/** The given answers for just these fields. */
export const answersFor = (fields: readonly Field[], given: Readonly<Record<string, unknown>>) =>
  Object.fromEntries(fields.filter((f) => f.key in given).map((f) => [f.key, given[f.key]]));

export function useCreateRequest(businessId: string, profileGaps: readonly Field[], dealFields: readonly Field[]) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values: Readonly<Record<string, unknown>>) => {
      const given = givenAnswers(values);
      const profile = answersFor(profileGaps, given);
      if (Object.keys(profile).length) await businessApi.updateBusiness(businessId, { answers: profile });
      const app = await businessApi.createApplication(businessId, answersFor(dealFields, given));
      await businessApi.submitApplication(app.id);
      return app;
    },
    onSuccess: (app) => {
      void queryClient.invalidateQueries({ queryKey: businessKeys.detail(businessId) });
      void queryClient.invalidateQueries({ queryKey: businessKeys.all });
      navigate(businessPaths.application(businessId, app.id));
    },
  });
}
