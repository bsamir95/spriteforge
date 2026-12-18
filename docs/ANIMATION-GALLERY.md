# Spriteforge animation gallery

[Back to Character & Animation Studio](../README.md#character--animation-studio)

All 37 modular actions, sampled across the four wardrobe variants. These are game-scale Spriteforge frames enlarged 4× with nearest-neighbor sampling. They repeat in the gallery for review; the actual clip metadata still distinguishes loops from one-shots.

![Four editable characters shown from the front, side, and back](images/character-wardrobe.png)

To inspect movement, follow the supporting foot during a walk, the tool tip during a swing, or the rod line from cast to reel. The gallery shows the current artwork as it is; it is not evidence of an external art-quality review.

## Movement and combat

| Idle | Walk | Run |
| --- | --- | --- |
| ![Idle preview](images/animation-gallery/idle.gif) | ![Walk preview](images/animation-gallery/walk.gif) | ![Run preview](images/animation-gallery/run.gif) |

| Jump | Sprint | Dodge |
| --- | --- | --- |
| ![Jump preview](images/animation-gallery/jump.gif) | ![Sprint preview](images/animation-gallery/sprint.gif) | ![Dodge preview](images/animation-gallery/dodge.gif) |

| Attack | Heavy attack | Block |
| --- | --- | --- |
| ![Attack preview](images/animation-gallery/attack.gif) | ![Heavy attack preview](images/animation-gallery/heavy-attack.gif) | ![Block preview](images/animation-gallery/block.gif) |

| Hurt | KO | Death |
| --- | --- | --- |
| ![Hurt preview](images/animation-gallery/hurt.gif) | ![KO preview](images/animation-gallery/ko.gif) | ![Death preview](images/animation-gallery/death.gif) |

## Farm, tools and fishing

| Water | Equip axe | Chop |
| --- | --- | --- |
| ![Water preview](images/animation-gallery/water.gif) | ![Equip axe preview](images/animation-gallery/equip-axe.gif) | ![Chop preview](images/animation-gallery/chop.gif) |

| Equip can | Till soil | Plant |
| --- | --- | --- |
| ![Equip can preview](images/animation-gallery/equip-can.gif) | ![Till soil preview](images/animation-gallery/till.gif) | ![Plant preview](images/animation-gallery/plant.gif) |

| Harvest | Mine | Scythe cut |
| --- | --- | --- |
| ![Harvest preview](images/animation-gallery/harvest.gif) | ![Mine preview](images/animation-gallery/mine.gif) | ![Scythe cut preview](images/animation-gallery/scythe.gif) |

| Dig | Cast | Wait |
| --- | --- | --- |
| ![Dig preview](images/animation-gallery/dig.gif) | ![Cast preview](images/animation-gallery/fish-cast.gif) | ![Wait preview](images/animation-gallery/fish-wait.gif) |

| Reel |  |  |
| --- | --- | --- |
| ![Reel preview](images/animation-gallery/fish-reel.gif) |  |  |

## Carry, interact and express

| Pick up | Carry idle | Carry walk |
| --- | --- | --- |
| ![Pick up preview](images/animation-gallery/pick-up.gif) | ![Carry idle preview](images/animation-gallery/carry-idle.gif) | ![Carry walk preview](images/animation-gallery/carry-walk.gif) |

| Put down | Push | Pull |
| --- | --- | --- |
| ![Put down preview](images/animation-gallery/put-down.gif) | ![Push preview](images/animation-gallery/push.gif) | ![Pull preview](images/animation-gallery/pull.gif) |

| Sit | Open | Wave |
| --- | --- | --- |
| ![Sit preview](images/animation-gallery/sit.gif) | ![Open preview](images/animation-gallery/open.gif) | ![Wave preview](images/animation-gallery/wave.gif) |

| Laugh | Cry | Talk |
| --- | --- | --- |
| ![Laugh preview](images/animation-gallery/laugh.gif) | ![Cry preview](images/animation-gallery/cry.gif) | ![Talk preview](images/animation-gallery/talk.gif) |

## Reproduce these images

From the repository root, run `node scripts/readme-animation-gallery.js`. It generates the wardrobe and previews from a fresh in-memory project. No image provider or API key is used.
