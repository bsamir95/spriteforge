// Legacy detailed-tool workflow tests use the explicit advanced view.
// Default five-stage usability is measured independently, without this helper.
export async function showReferenceStudioAll(page){
  const toggle=page.locator('[data-reference-all]')
  await toggle.waitFor({state:'visible'})
  await toggle.click()
}
