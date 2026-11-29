import { describe, expect, it } from 'vitest';
import { CHECK, newLender, newVersion, pgErrorCode, UNIQUE, useTestDb } from '../../../test/helpers';
import { businesses, loanApplications, matchResults, underwritingRuns } from '../index';

describe('applications schema constraints', () => {
  const db = useTestDb();

  it('enforces submitted_at and withdrawn_at invariants on loan_applications', async () => {
    const [biz] = await db.insert(businesses).values({ name: 'Acme' }).returning();
    expect(
      await pgErrorCode(db.insert(loanApplications).values({ businessId: biz!.id, status: 'submitted', submittedAt: null })),
    ).toBe(CHECK);
    expect(
      await pgErrorCode(db.insert(loanApplications).values({ businessId: biz!.id, status: 'withdrawn', withdrawnAt: null })),
    ).toBe(CHECK);
    expect(
      await pgErrorCode(db.insert(loanApplications).values({ businessId: biz!.id, status: 'draft', withdrawnAt: new Date() })),
    ).toBe(CHECK);
  });

  it('enforces fit_score range, eligible/status alignment, and (run_id, lender_id) uniqueness on match_results', async () => {
    const [biz] = await db.insert(businesses).values({ name: 'Acme' }).returning();
    const [app] = await db.insert(loanApplications).values({ businessId: biz!.id }).returning();
    const [run] = await db.insert(underwritingRuns).values({ applicationId: app!.id }).returning();
    const lender = await newLender(db, 'stearns');
    const version = await newVersion(db, lender.id, 1, 'published');

    expect(
      await pgErrorCode(
        db.insert(matchResults).values({
          runId: run!.id,
          lenderId: lender.id,
          policyVersionId: version.id,
          status: 'needs_info',
          eligible: true,
          summary: 'bad eligible flag',
          fitScore: 50,
        }),
      ),
    ).toBe(CHECK);

    expect(
      await pgErrorCode(
        db.insert(matchResults).values({
          runId: run!.id,
          lenderId: lender.id,
          policyVersionId: version.id,
          status: 'eligible',
          eligible: true,
          summary: 'bad fit score',
          fitScore: 105,
        }),
      ),
    ).toBe(CHECK);

    await db.insert(matchResults).values({
      runId: run!.id,
      lenderId: lender.id,
      policyVersionId: version.id,
      status: 'eligible',
      eligible: true,
      summary: 'ok',
      fitScore: 80,
    });
    expect(
      await pgErrorCode(
        db.insert(matchResults).values({
          runId: run!.id,
          lenderId: lender.id,
          policyVersionId: version.id,
          status: 'eligible',
          eligible: true,
          summary: 'duplicate',
          fitScore: 80,
        }),
      ),
    ).toBe(UNIQUE);
  });
});
