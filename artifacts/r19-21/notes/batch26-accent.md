## 1440 red
dock (main screen): pseudo-elements 1 (outside 1); glows/outlines 1 (outside 0); working shadow inside: true; root overflow clip/clip -> FAIL
  pseudo aside.agent-dock.dock-edge-strip.surface-question::after in aside.agent-dock.dock-edge-strip.surface-question overflow clip/clip size 3x211 animated 1 outside by 211px at 0ms OUTSIDE
  working shadow rgb(237, 172, 126) -3px 0px 0px 0px inset button 1403,445,1433,475 inside dock
settings preview: pseudo-elements 1 (outside 1); glows/outlines 0 (outside 0); working shadow inside: n/a; root overflow clip/clip -> FAIL
  pseudo div.surface-preview.surface-edge-strip.surface-questio::after in div.surface-preview.surface-edge-strip.surface-questio overflow clip/clip size 3x17.25 animated 1 outside by 17.3px at 0ms OUTSIDE
1440 red result: FAIL (dock rendered true, preview rendered true)
## 390 red
dock (main screen): not rendered at 390px (.agent-dock)
settings preview: pseudo-elements 1 (outside 1); glows/outlines 0 (outside 0); working shadow inside: n/a; root overflow clip/clip -> FAIL
  pseudo div.surface-preview.surface-edge-strip.surface-questio::after in div.surface-preview.surface-edge-strip.surface-questio overflow clip/clip size 3x17.25 animated 1 outside by 17.3px at 0ms OUTSIDE
390 red result: FAIL (dock rendered false, preview rendered true)
## 1440 green
dock (main screen): pseudo-elements 0 (outside 0); glows/outlines 1 (outside 0); working shadow inside: true; root overflow clip/clip -> PASS
  working shadow rgb(237, 172, 126) -3px 0px 0px 0px inset button 1403,445,1433,475 inside dock
settings preview: pseudo-elements 0 (outside 0); glows/outlines 0 (outside 0); working shadow inside: n/a; root overflow clip/clip -> PASS
1440 green result: PASS (dock rendered true, preview rendered true)
## 390 green
dock (main screen): not rendered at 390px (.agent-dock)
settings preview: pseudo-elements 0 (outside 0); glows/outlines 0 (outside 0); working shadow inside: n/a; root overflow clip/clip -> PASS
390 green result: PASS (dock rendered false, preview rendered true)
