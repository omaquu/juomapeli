import './ui/style.css'
import './ui/dialogs.css'
import './customization/Studio.css'
import { Engine } from './core/Engine'
async function boot() {
  await Promise.all([
    document.fonts.load('italic 800 24px "Barlow Condensed"'),
    document.fonts.load('760 16px "Nunito Sans Variable"'),
  ])
  const game = new Engine()
  Object.assign(window, { game })
  await game.init()
}
boot().catch((error) => {
  console.error(error)
  document.querySelector('#loading span')!.textContent = 'Käynnistys epäonnistui: ' + error.message
})