const {test, expect} = require('@playwright/test');

async function fillNumber(page,id,value){await page.locator(`[data-raw-id="${id}"]`).fill(String(value));}

test('player form shows live metrics, validates totals and calculates',async ({page})=>{
  await page.goto('/');
  await page.evaluate(()=>localStorage.removeItem('cm-fuzzy-workspace-v1'));
  await page.reload();
  await page.locator('button[data-view="player"]').dispatchEvent('click');
  await expect(page.locator('#model-select')).toHaveValue('cm@3');
  await expect(page.locator('[data-section="identity"]')).toBeVisible();

  await page.locator('[data-player-mode="complete"]').dispatchEvent('click');
  await page.locator('input[name="name"]').fill('Joueur Playwright');
  await page.locator('input[name="minutes"]').fill('900');
  await page.locator('#profile-select').selectOption('organisateur');

  await fillNumber(page,'passes_completed',410);
  await fillNumber(page,'passes_attempted',500);
  await fillNumber(page,'key_passes_total',21);
  await fillNumber(page,'prog_passes_total',72);
  await fillNumber(page,'prog_carries_total',34);
  await fillNumber(page,'xa_total',1.8);
  await fillNumber(page,'shots_on_target_total',8);
  await fillNumber(page,'goal_contrib_total',2.5);
  await fillNumber(page,'sca_total',30);
  await fillNumber(page,'xg_total',3);
  await fillNumber(page,'recoveries_total',68);
  await fillNumber(page,'interceptions_total',18);
  await fillNumber(page,'defensive_duels_won',25);
  await fillNumber(page,'defensive_duels_total',50);
  await fillNumber(page,'aerial_duels_won',12);
  await fillNumber(page,'aerial_duels_total',24);
  await fillNumber(page,'dribbles_won',15);
  await fillNumber(page,'dribbles_attempted',22);
  await fillNumber(page,'turnovers_total',20);
  await expect(page.locator('[data-raw-id="xa_total"]')).toHaveValue('1.8');
  await expect(page.locator('[data-raw-id="goal_contrib_total"]')).toHaveValue('2.5');

  await expect(page.locator('#live-metrics')).toContainText('82 %');

  await fillNumber(page,'passes_attempted',100);
  await fillNumber(page,'passes_completed',150);
  await expect(page.locator('[data-error-for="raw_passes_completed"]')).toContainText('ne peut pas dépasser');

  await fillNumber(page,'passes_attempted',500);
  await fillNumber(page,'passes_completed',410);
  await page.getByRole('button',{name:'Calculer l’évaluation'}).click();
  await expect(page.locator('#player-result')).toContainText('Joueur Playwright');
  await expect(page.locator('#player-result')).toContainText('/ 100');
});
