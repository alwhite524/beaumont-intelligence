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
        'Obtain current Phase II addenda and bid results, and a construction schedule identifying each phase.',
        'Reconcile actual spending, change orders, grant reimbursements, and remaining funding by phase.',
        'Add completion, Council acceptance, and opening records as they become available.'
      ]
    },
    'animal-control': {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 0 },
      tasks: [
        'Obtain further comparable service volumes, response times, shelter outcomes, and contract performance.',
        'Obtain completed shelter design, construction and operating costs, and transition milestones.',
        'Complete multi-year staffing, complaints, and enforcement records.'
      ]
    },
    potrero: {
      points: { history: 20, status: 20, sources: 20, finance: 20, followThrough: 10 },
      tasks: [
        'Add later progress reports, verify the detour’s actual dates and impacts, and document schedule changes.',
        'Reconcile construction change orders and payments with the awarded contract and document final acceptance when available.'
      ]
    },
    pennsylvania: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 0 },
      tasks: [
        'Verify the final funding plan and remaining gap after the RCTC delivery transition.',
        'Obtain right-of-way certification, utility relocation status, verified signed environmental and outstanding permit records, and current construction-readiness records.',
        'Add the construction award and notice to proceed when available.'
      ]
    },
    budget: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 10 },
      tasks: [
        'Reconcile adopted budgets and amendments with actual spending by fund, and identify what the published audits cover. Project costs require separate project-level accounting.',
        'Reconcile the published FY 2026–27 budget book and archived agenda schedules with workshop changes; obtain executed adoption records.',
        'Expand prior-year budget, debt, and project-accounting comparisons.'
      ]
    },
    police: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 10 },
      tasks: [
        'Obtain department-wide filled positions and vacancies, and comparable multi-year workload, response, clearance, use-of-force, and complaint records.',
        'Document final station financing, design scope, delivery schedule, and later-phase decisions.',
        'Obtain further technology implementation records, audits, invoices, and measured outcomes.'
      ]
    },
    downtown: {
      points: { history: 20, status: 20, sources: 20, finance: 10, followThrough: 10 },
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
          <div><strong>Evidence still needed</strong><ul>${tasks}</ul></div>
        </div>
      </details>
    </div>`;

  const firstSection = main.querySelector(':scope > section');
  if (firstSection && (firstSection.classList.contains('budget-hero') || firstSection.classList.contains('project-section'))) firstSection.insertAdjacentElement('afterend', section);
  else main.insertAdjacentElement('afterbegin', section);
  if (location.hash === '#center-completeness') section.querySelector('details').open = true;
})();
