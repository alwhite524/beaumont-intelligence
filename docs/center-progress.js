(() => {
  const criteria = {
    history: ['Historical coverage', 'Key milestones and decisions are dated and explained.'],
    status: ['Current status', 'The overview reflects the latest documented project stage or service status.'],
    sources: ['Primary-source support', 'Key claims link to records such as minutes, packets, agreements, or official reports.'],
    finance: ['Financial reconciliation', 'Funding sources, authorizations, estimates, and actual spending are reconciled where records are available.'],
    followThrough: ['Documented follow-through', 'Later records show how decisions were carried out and what resulted.']
  };

  const configs = {
    'stewart-park': {
      evidenceUpdate: 'The City’s Phase II invitation to bid was published November 24, 2026, with bids due January 11, 2027. A third-party copy of the invitation is available; current addenda and the later bid outcome remain to be verified. <a class="text-link" href="stewart-park.html">Review the schedule evidence</a>.',
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 10 },
      tasks: [
        'Obtain current Phase II addenda and bid results, and a construction schedule identifying each phase.',
        'Reconcile actual spending, change orders, grant reimbursements, and remaining funding by phase.',
        'Add completion, Council acceptance, and opening records as they become available.'
      ]
    },
    'animal-control': {
      evidenceUpdate: 'The center reports 2,428 calls for FY 2024–25 and documents interim sheltering and authorization to design a 24-kennel City shelter. <a class="text-link" href="animal-control-performance.html">Review workload</a> and <a class="text-link" href="animal-control.html">the shelter transition</a>.',
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 0 },
      tasks: [
        'Obtain further comparable service volumes, response times, shelter outcomes, and contract performance.',
        'Obtain completed shelter design, construction and operating costs, and transition milestones.',
        'Complete multi-year staffing, complaints, and enforcement records.'
      ]
    },
    potrero: {
      points: { history: 20, status: 20, sources: 20, finance: 20, followThrough: 10 },
      evidenceUpdate: 'The September 5, 2023 Item J.6 baseline agreement and exhibits are archived, together with the staff report, funding snapshot, and TCEP materials. <a class="text-link" href="documents/viewer.html?url=https%3A%2F%2Fdocuments.beaumontintelligence.com%2Fofficial-documents%2F2023-09-05%2Fj-6-phase-ii-baseline-agreement-and-exhibits.pdf&amp;title=Phase+II+baseline+agreement+and+exhibits&amp;agendaDate=2023-09-05&amp;returnUrl=..%2Fpotrero-interchange.html%23center-completeness&amp;returnLabel=Return+to+Potrero+completeness">View baseline agreement and exhibits</a> or <a class="text-link" href="briefings/2023-09-05-sources.html#item-j-6">review all J.6 documents</a>. The December 19, 2023 reimbursement amendment and design award also document early funding and design authority. The center records the April 2026 groundbreaking, reported May construction start, October progress report, December update and planned truck detour, and anticipated 2028 opening. <a class="text-link" href="potrero-interchange-construction.html">Review the construction record</a>.',
      tasks: [
        'Add later progress reports, verify the detour’s actual dates and impacts, and document schedule changes.',
        'Reconcile construction change orders and payments with the awarded contract and document final acceptance when available.'
      ]
    },
    pennsylvania: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 0 },
      evidenceUpdate: 'The overview documents the transition to RCTC, approximately 65% design and reported environmental clearance. CEQAnet provides the filed November 2025 exemption notice; its signature and any separate underlying determination remain to be verified. The August staff estimate and funding figures are documented, but the post-withdrawal funding plan remains unresolved. <a class="text-link" href="pennsylvania-grade-separation.html">Review the project overview</a> and <a class="text-link" href="pennsylvania-grade-separation-evidence.html">remaining evidence gaps</a>.',
      tasks: [
        'Verify the final funding plan and remaining gap after the RCTC delivery transition.',
        'Obtain right-of-way certification, utility relocation status, verified signed environmental and outstanding permit records, and current construction-readiness records.',
        'Add the construction award and notice to proceed when available.'
      ]
    },
    budget: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 10 },
      evidenceUpdate: 'The June 16 meeting record documents unanimous adoption of the FY 2026–27 operating budget and five-year CIP; the <a class="text-link" href="briefings/2026-06-16-sources.html">agenda archive</a> indexes the staff report, proposed resolutions, fund schedules and CIP. The September agenda archive indexes the final FY 2026–27 budget book and Budget in Brief, and the City publishes a digital budget book. The center also includes an FY 2025–26 audit briefing. <a class="text-link" href="budget-evidence.html#src-0024">Review adoption</a> and <a class="text-link" href="budget-audits.html">the audit</a>.',
      tasks: [
        'Connect adopted budgets and amendments to actual spending and audited results by fund.',
        'Reconcile the published FY 2026–27 budget book and archived agenda schedules with workshop changes; obtain executed adoption records.',
        'Expand prior-year budget, debt, and project-accounting comparisons.'
      ]
    },
    police: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 10 },
      evidenceUpdate: 'The center documents a City dispatch staffing snapshot, FY2025 reported calls and response time, and the audited report’s account of CAD and records-management implementation. <a class="text-link" href="police-staffing.html">Review staffing</a> and <a class="text-link" href="police-operations.html">operations evidence</a>.',
      tasks: [
        'Obtain department-wide filled positions and vacancies, and comparable multi-year workload, response, clearance, use-of-force, and complaint records.',
        'Document final station financing, design scope, delivery schedule, and later-phase decisions.',
        'Obtain further technology implementation records, audits, invoices, and measured outcomes.'
      ]
    },
    downtown: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 10 },
      evidenceUpdate: 'October 20 Council minutes confirm the Phase I design motion; corrected cost figures come from the transcript. The Council actions page documents the December 15 façade reimbursement and property actions. <a class="text-link" href="downtown-revitalization-council-actions.html">Review the actions</a>.',
      tasks: [
        'Track reimbursement payment and the outcome of negotiations for 105 W. Sixth Street.',
        'Reconcile design contract payments and the project accounts behind the January 2026 spending summary.',
        'Track funding, construction, and the results of later downtown improvements.'
      ]
    }
  };

  const filename = location.pathname.split('/').pop().replace(/\.html$/, '') || '';
  const page = document.body.dataset.page || '';
  const filenameKeys = { 'stewart-park': 'stewart-park', 'animal-control': 'animal-control', 'potrero-interchange': 'potrero', 'pennsylvania-grade-separation': 'pennsylvania', 'budget': 'budget', 'police': 'police', 'downtown-revitalization': 'downtown' };
  const key = filenameKeys[filename] || Object.keys(configs).find(name => page === name || page.startsWith(`${name}-`));
  const main = document.querySelector('main');
  if (!key || !main || document.querySelector('.center-completeness')) return;

  const config = configs[key];
  const percent = Object.values(config.points).reduce((total, points) => total + points, 0);
  const scoring = Object.entries(criteria).map(([criterion, [label, description]]) =>
    `<li><strong>${label} · ${config.points[criterion]}/20</strong> ${description}</li>`
  ).join('');
  const tasks = config.tasks.map(task => `<li>${task}</li>`).join('');
  const evidenceUpdate = config.evidenceUpdate ? `<p><strong>Evidence already documented</strong></p><p>${config.evidenceUpdate}</p>` : '';
  const section = document.createElement('section');
  section.className = 'center-completeness';
  section.id = 'center-completeness';
  section.setAttribute('aria-label', 'Intelligence Center completeness');
  section.innerHTML = `
    <div class="wrap">
      <details>
        <summary>
          <span><strong>Center completeness</strong><small>Published research and evidence coverage</small></span>
          <span class="center-completeness-score"><strong>${percent}%</strong></span>
          <span class="center-completeness-action">Scoring and evidence gaps <span aria-hidden="true">⌄</span></span>
        </summary>
        <div class="center-completeness-body">
          <div>
            <strong>How this score was calculated</strong>
            <p>Each criterion earns 20 points for well-documented coverage, 10 for partial coverage, or 0 when the reviewed records lack sufficient evidence. The five scores add up to 100 possible points.</p>
            <ul>${scoring}</ul>
          </div>
          <div>${evidenceUpdate}<strong>Evidence still needed</strong><ul>${tasks}</ul></div>
        </div>
      </details>
    </div>`;

  const firstSection = main.querySelector(':scope > section');
  if (firstSection && (firstSection.classList.contains('budget-hero') || firstSection.classList.contains('project-section'))) firstSection.insertAdjacentElement('afterend', section);
  else main.insertAdjacentElement('afterbegin', section);
  if (location.hash === '#center-completeness') section.querySelector('details').open = true;
})();
