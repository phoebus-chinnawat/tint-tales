import { test, expect } from '@playwright/test'
const click = (p, k) => p.locator('[data-do=' + k + ']').click()
for (const [mode, tie] of [
  ['quick', false],
  ['duo', false],
  ['quick', true],
])
  test(
    mode + (tie ? ' shared win' : ' complete match'),
    async ({ browser }) => {
      const errors = []
      async function enter(name, code, observer = false) {
        const p = await browser.newPage(
          observer ? { viewport: { width: 375, height: 812 } } : {},
        )
        p.on('pageerror', (e) => errors.push(e.message))
        await p.goto(code ? '/?room=' + code : '/')
        await p.locator('[name=nickname]').fill(name)
        if (!code) {
          await click(p, 'rules')
          await click(p, 'close')
          await click(p, 'music')
          await click(p, 'music')
          await click(p, mode)
        } else if (observer) await p.locator('[name=observer]').check()
        await p.locator('#entry .primary').click()
        await expect(p.locator('.roomtop')).toBeVisible({ timeout: 16000 })
        return p
      }
      const host = await enter('Mali')
      const code = await host.locator('.code b').innerText()
      const guest = await enter('Som', code)
      const watch = await enter('Eye', code, true)
      await watch.getByText('🔥', { exact: true }).click()
      await expect(guest.locator('.history')).toContainText('Eye')
      await click(host, 'start')
      for (const [giver, other] of [
        [host, guest],
        [guest, host],
      ]) {
        const star = giver.locator('.board button').filter({ hasText: '★' })
        await expect(star).toHaveCount(1)
        const target = Number(await star.getAttribute('data-cell'))
        for (let i = 0; i < (mode === 'duo' ? 2 : 1); i++) {
          await giver.locator('#clue input').fill(i ? 'ท้องฟ้า' : 'ทะเล')
          await giver.locator('#clue button').click()
          await expect(other.locator('.board button:enabled')).toHaveCount(96)
          await expect(watch.locator('.board button')).toHaveCount(96)
          for (const p of [watch, other])
            await expect(p.locator('.board')).not.toContainText('★')
          await expect(watch.locator('.board button:enabled')).toHaveCount(0)
          await other
            .locator(
              '[data-cell="' +
                (giver === host || tie ? target : (target + 48) % 96) +
                '"]',
            )
            .click()
          await click(other, 'guess')
        }
        await expect(watch.locator('.stage h2')).toContainText('เฉลย')
        await click(host, 'next')
      }
      for (const p of [host, guest, watch]) {
        await expect(p.locator('.winner')).toHaveText(
          tie ? 'Mali • Som' : 'Som',
        )
        await expect(p.locator('.person b')).toHaveText(
          tie ? ['7', '7'] : ['5', '2'],
        )
        expect(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBeTruthy()
      }
      await click(host, 'reset')
      await expect(guest.locator('.code')).toBeVisible()
      expect(errors).toEqual([])
      await Promise.all([guest.close(), watch.close(), host.close()])
    },
  )

test('three players, late observer, private guesses and disconnect recovery', async ({
  browser,
}) => {
  const [a, b, c, d] = await Promise.all(
    Array.from({ length: 4 }, () => browser.newPage()),
  )
  await a.goto('/')
  await a.locator('[name=nickname]').fill('Ally')
  await a.locator('#entry .primary').click()
  const code = await a.locator('.code b').innerText()
  async function join(p, n, observer = false) {
    await p.goto('/?room=' + code)
    await p.locator('[name=nickname]').fill(n)
    if (observer) await p.locator('[name=observer]').check()
    await p.locator('#entry .primary').click()
    await expect(p.locator('.roomtop')).toBeVisible()
  }
  await join(b, 'Bee')
  await join(c, 'Cee')
  await click(a, 'start')
  await a.locator('#clue input').fill('ดอกไม้')
  await a.locator('#clue button').click()
  await b.locator('[data-cell="12"]').click()
  await click(b, 'guess')
  await expect(c.locator('.board')).not.toContainText('●')
  await join(d, 'Dee', true)
  await expect(d.locator('.stage')).toContainText('ดอกไม้')
  await expect(d.locator('.board')).not.toContainText('●')
  await c.locator('[data-cell="12"]').click()
  await click(c, 'guess')
  await expect(d.locator('.stage')).toContainText('เฉลย')
  await click(a, 'next')
  await expect(b.locator('#clue')).toBeVisible()
  c.on('dialog', (dialog) => dialog.accept())
  await click(c, 'leave')
  await expect(b.locator('.code')).toBeVisible()
  await expect(a.locator('.person')).toHaveCount(2)
  await Promise.all([a, b, c, d].map((p) => p.close()))
})

test('landing adapts to narrow screens', async ({ page }, info) => {
  await page.goto('/')
  for (const width of [1366, 375, 320]) {
    await page.setViewportSize({ width, height: 850 })
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({
      path: info.outputPath('landing-' + width + '.png'),
      fullPage: true,
    })
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy()
  }
})
