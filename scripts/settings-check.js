export default async (page, url) => {
  const assert = (condition, text) => {
    if (!condition) throw Error(text)
  }
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const button = (name, root = page) => root.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  const preferences = () => page.evaluate(() => JSON.parse(localStorage.getItem('spriteforge.preferences')))
  async function checkHeader() {
    for (const width of [320, 375, 620, 640, 768, 926, 1024, 1181, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      const clipped = await page
        .locator('#top button')
        .evaluateAll((buttons) =>
          buttons
            .filter((b) => b.getBoundingClientRect().right > window.innerWidth || !b.clientWidth)
            .map((b) => b.dataset.do),
        )
      assert(!clipped.length, 'Header clipped at ' + width + 'px: ' + clipped.join(', '))
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(url)
  await button('Settings').waitFor()
  assert((await page.locator('html').getAttribute('lang')) === 'en', 'English must be the default')
  await page.screenshot({ path: 'output/playwright/readme-editor.png' })
  await button('Help').click()
  await button('Open Create', dialog).waitFor()
  await page.screenshot({ path: 'output/playwright/readme-guide.png' })
  await button('Open Create', dialog).click()
  await button('Forest Cottage', dialog).click()
  await button('Compare', dialog).click()
  await button('Create all 6', dialog).waitFor()
  await dialog.locator('#createArt:enabled').waitFor()
  await page.screenshot({ path: 'output/playwright/readme-compare.png' })
  await button('Close', dialog).click()
  await checkHeader()
  await button('Settings').click()
  await dialog.getByLabel('Interface language').waitFor()
  await page.screenshot({ path: 'output/playwright/readme-settings.png' })
  await dialog.getByLabel('Interface language').selectOption('az')
  await dialog.getByLabel('Theme').selectOption('light')
  await dialog.getByLabel('Show pixel grid on startup').check()
  await button('Save settings', dialog).click()
  await button('Parametrlər').waitFor()
  assert(
    (await page.locator('html').getAttribute('lang')) === 'az',
    'Azerbaijani locale must update the document',
  )
  assert(
    await page.locator('html').evaluate((el) => el.classList.contains('light')),
    'Light theme must apply immediately',
  )
  assert(await page.getByPlaceholder('Resursları axtar...').isVisible(), 'Azerbaijani library labels missing')
  await button('Qısayollar', dialog).click()
  await dialog.getByRole('searchbox').fill('Karandaş')
  assert(
    (await dialog.locator('#shortcut-list').innerText()) === 'Karandaş\nB',
    'Search must match translated labels',
  )
  await button('Bağla', dialog).click()
  await checkHeader()
  await page.reload()
  await button('Parametrlər').click()
  assert((await preferences()).language === 'az', 'Azerbaijani preference must persist')
  assert(
    await dialog.getByLabel('Başlanğıcda piksel torunu göstər').isChecked(),
    'Grid preference must persist',
  )
  await dialog.getByLabel('İnterfeys dili').selectOption('ru')
  await button('Parametrləri saxla', dialog).click()
  await button('Настройки').waitFor()
  assert(
    (await page.locator('html').getAttribute('lang')) === 'ru',
    'Russian locale must update the document',
  )
  await button('Закрыть', dialog).click()
  await checkHeader()
  const shortcut = (key, code, metaKey = false) =>
    page.locator('body').dispatchEvent('keydown', { key, code, metaKey, bubbles: true, cancelable: true })
  await shortcut('у', 'KeyE')
  await page.locator('#rail [data-do="tool:eraser"].active').waitFor()
  await shortcut('и', 'KeyB', true)
  assert(
    await page.locator('#rail [data-do="tool:eraser"].active').isVisible(),
    'Reserved system shortcut intercepted',
  )
  await shortcut('и', 'KeyB')
  await page.locator('#rail [data-do="tool:pencil"].active').waitFor()
  await page.setViewportSize({ width: 360, height: 800 })
  await page.screenshot({ path: 'output/playwright/ru-phone.png' })
  await button('Создать', page.locator('#top')).click()
  await button('Лесной домик', dialog).click()
  await button('Сравнить', dialog).click()
  await dialog.locator('#createArt:enabled').waitFor()
  await page.screenshot({ path: 'output/playwright/ru-compare.png' })
  assert(
    await dialog.locator('#compareSet').getByRole('button', { name: 'Акварель' }).isVisible(),
    'Russian generator labels missing',
  )
  await button('Закрыть', dialog).click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await button('Настройки').click()
  await button('Сбросить параметры', dialog).click()
  await button('Settings').waitFor()
  const defaults = await preferences()
  assert(
    defaults.language === 'en' && defaults.theme === 'dark' && !defaults.grid,
    'Reset must restore defaults',
  )
  await button('Close', dialog).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await button('Settings').focus()
  await page.keyboard.press('Space')
  assert(
    await dialog.getByLabel('Interface language').isVisible(),
    'Language setting must be accessible on narrow screens',
  )
  await page.screenshot({ path: 'output/playwright/settings-phone.png' })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Storage disabled')
      },
    })
  })
  await page.reload()
  await button('Settings').click()
  await dialog.getByLabel('Interface language').selectOption('az')
  await button('Save settings', dialog).click()
  await button('Parametrlər').waitFor()
  assert(errors.length === 0, errors.join('\n'))
  return { languages: ['en', 'az', 'ru'], browserErrors: errors }
}
