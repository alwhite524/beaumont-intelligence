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
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 10 },
      tasks: [
        'Verify the current bid and construction schedule by phase.',
        'Reconcile actual spending, change orders, grant reimbursements, and remaining funding by phase.',
        'Add completion, Council acceptance, and opening records as they become available.'
      ]
    },
    'animal-control': {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 0 },
      tasks: [
        'Add recent service volumes, response times, shelter outcomes, and contract performance.',
        'Document municipal shelter design, construction and operating costs, and transition milestones.',
        'Complete multi-year staffing, complaints, and enforcement records.'
      ]
    },
    potrero: {
      points: { history: 20, status: 20, sources: 20, finance: 20, followThrough: 10 },
      evidenceUpdate: 'The September 5, 2023 Item J.6 baseline agreement and exhibits are archived, together with the staff report, funding snapshot, and TCEP materials. <a class="text-link" href="documents/viewer.html?url=https%3A%2F%2Fdocuments.beaumontintelligence.com%2Fofficial-documents%2F2023-09-05%2Fj-6-phase-ii-baseline-agreement-and-exhibits.pdf&amp;title=Phase+II+baseline+agreement+and+exhibits&amp;agendaDate=2023-09-05&amp;returnUrl=..%2Fpotrero-interchange.html%23center-completeness&amp;returnLabel=Return+to+Potrero+completeness">View baseline agreement and exhibits</a> or <a class="text-link" href="briefings/2023-09-05-sources.html#item-j-6">review all J.6 documents</a>. The December 19, 2023 reimbursement amendment and design award also document early funding and design authority.',
      tasks: [
        'Add dated RCTC construction updates, schedule changes, and traffic impacts.',
        'Reconcile construction change orders and payments with the awarded contract and document final acceptance when available.'
      ]
    },
    pennsylvania: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 0 },
      evidenceUpdate: 'The overview documents the transition to RCTC, approximately 65% design, and unresolved delivery risks. <a class="text-link" href="pennsylvania-grade-separation.html">Review the project overview</a> and <a class="text-link" href="pennsylvania-grade-separation-evidence.html">remaining evidence gaps</a>.',
      tasks: [
        'Verify the final funding plan and remaining gap after the RCTC delivery transition.',
        'Obtain current right-of-way certification, utility relocation, environmental approvals, and construction-readiness records.',
        'Add the construction award and notice to proceed when available.'
      ]
    },
    budget: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 10 },
      evidenceUpdate: 'The June 16 meeting record documents unanimous adoption of the FY 2026–27 operating budget and five-year CIP. <a class="text-link" href="budget-evidence.html#src-0024">Review the adoption record</a>.',
      tasks: [
        'Connect adopted budgets and amendments to actual spending and audited results by fund.',
        'Obtain the FY 2026–27 adopted budget book, staff report, and resolutions, and reconcile them with workshop changes.',
        'Expand prior-year budget, debt, and project-accounting comparisons.'
      ]
    },
    police: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 10 },
      evidenceUpdate: 'The center documents a City dispatch staffing snapshot and FY2025 reported calls, priority-one response time, and cleared cases. <a class="text-link" href="police-staffing.html">Review staffing</a> and <a class="text-link" href="police-operations.html">operations evidence</a>.',
      tasks: [
        'Obtain department-wide filled positions and vacancies, and comparable multi-year workload, response, clearance, use-of-force, and complaint records.',
        'Document final station financing, design scope, delivery schedule, and later-phase decisions.',
        'Add technology implementation records, audits, invoices, and measured outcomes.'
      ]
    },
    downtown: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 10 },
      evidenceUpdate: 'The Council actions page documents the December 15 façade reimbursement and property actions. <a class="text-link" href="downtown-revitalization-council-actions.html">Review the actions</a>.',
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
