"""Who they are, in numbers. Faces are invented; no likeness is intended."""
def W(clothes, mat, hair, brow='eyebrow001', shoes='shoes03', puff=0, lash='eyelashes01', teeth='teeth_base'):
    w = [(f'clothes/{clothes}', mat, dict(puff=puff))] + ([(f'clothes/{shoes}', mat.rsplit('_', 1)[0] + '_shoes')] if shoes else [])
    if hair: w.append((f'hair/{hair}', mat.rsplit('_', 1)[0] + '_hair'))
    p = mat.rsplit('_', 1)[0]
    return w + [('eyes/low-poly', p + '_eyes'), (f'eyebrows/{brow}', p + '_brows', dict(morph=1)), (f'eyelashes/{lash}', 'ch_lashes', dict(morph=1)), (f'teeth/{teeth}', 'ch_teeth', dict(morph=1)), ('tongue/tongue01', 'ch_tongue', dict(morph=1))]

PEOPLE = {
 'dale': dict(tall=1.8, sex='male', age=59, race=dict(caucasian=1), muscle=.62, weight=.68, height=.62, skin='middleage_caucasian_male', skin2=('old_caucasian_male', .5), eyes='grey', ruddy=.10, stubble=.42,
    face={'head/head-square': .5, 'head/head-fat-incr': .25, 'nose/nose-hump-incr': .4, 'nose/nose-scale-horiz-incr': .35, 'nose/nose-volume-incr': .3, 'chin/chin-width-incr': .4, 'chin/chin-jaw-drop-incr': .3, 'eyes/*-eye-bag-incr': .5, 'eyes/*-eye-eyefold-down': .5, 'mouth/mouth-laugh-lines-in': .5, 'mouth/mouth-scale-horiz-incr': .2, 'forehead/forehead-temple-decr': .2, 'neck/neck-scale-horiz-incr': .4, 'ears/*-ear-scale-incr': .35},
    wear=W('male_casualsuit05', 'ch_dale_cloth', 'short02', 'eyebrow010', puff=.003), hair=((.42, .40, .37), .35), cloth=dict(jacket=(.42, .29, .17), shirt='flannel', jeans=(.62, .62, .66)), extra=[dict(kind='cap', mat='ch_dale_cap')]),
 'marcus': dict(tall=1.76, sex='male', age=37, race=dict(caucasian=.55, asian=.25, african=.2), muscle=.66, weight=.55, height=.60, skin='middleage_asian_male', skin2=('young_caucasian_male', .35), tan=(.86, .77, .68), eyes='brown', stubble=.35,
    face={'head/head-oval': .4, 'head/head-rectangular': .3, 'nose/nose-scale-horiz-incr': .3, 'nose/nose-base-down': .2, 'chin/chin-prominent-incr': .3, 'cheek/*-cheek-bones-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .3, 'eyebrows/eyebrows-trans-down': .2, 'eyes/*-eye-corner2-down': .2},
    wear=W('male_casualsuit05', 'ch_marcus_cloth', 'short01', 'eyebrow006', puff=.004), hair=((.05, .043, .038), .5), cloth=dict(jacket=(.085, .065, .05), shirt=(.55, .44, .28), jeans=(.21, .16, .11), solid=True, patch=True), extra=[dict(kind='badge', mat='brass')]),
 'lowell': dict(tall=1.74, sex='male', age=74, race=dict(caucasian=1), muscle=.34, weight=.34, height=.55, skin='old_caucasian_male', eyes='lightblue', pale=.16, stubble=.2,
    face={'head/head-oval': .6, 'head/head-fat-decr': .6, 'nose/nose-scale-vert-incr': .5, 'nose/nose-scale-depth-incr': .3, 'chin/chin-width-decr': .4, 'chin/chin-prominent-decr': .4, 'eyes/*-eye-bag-incr': .7, 'eyes/*-eye-push1-in': .4, 'cheek/*-cheek-volume-decr': .6, 'mouth/mouth-upperlip-volume-decr': .6, 'mouth/mouth-lowerlip-volume-decr': .4, 'mouth/mouth-laugh-lines-in': .6, 'ears/*-ear-scale-vert-incr': .6, 'ears/*-ear-lobe-incr': .6, 'neck/neck-scale-horiz-decr': .4},
    wear=W('male_casualsuit01', 'ch_lowell_cloth', 'short04', 'eyebrow009', shoes=None), hair=((.63, .62, .59), .25), cloth=dict(shirt=(.40, .44, .43), jeans=(.26, .27, .27), worn=.35)),
 'cody': dict(tall=1.78, sex='male', age=25, race=dict(caucasian=1), muscle=.42, weight=.44, height=.56, skin='young_caucasian_male2', eyes='brownlight', ruddy=.04,
    face={'head/head-round': .4, 'nose/nose-point-up': .3, 'nose/nose-scale-horiz-decr': .1, 'chin/chin-height-decr': .2, 'ears/*-ear-wing-incr': .5, 'eyes/*-eye-scale-incr': .2, 'mouth/mouth-scale-horiz-decr': .1},
    wear=W('male_casualsuit03', 'ch_cody_cloth', 'short02', 'eyebrow003'), hair=((.30, .19, .11), .55), cloth=dict(shirt=(.13, .17, .25), jeans=(.40, .36, .28), solid=True), extra=[dict(kind='headset', mat='plastic_black')]),
 'steph': dict(tall=1.67, sex='female', age=38, race=dict(caucasian=1), muscle=.45, weight=.55, height=.5, skin='middleage_caucasian_female', skin2=('young_caucasian_female', .55), eyes='green', ruddy=.05,
    face={'head/head-round': .35, 'nose/nose-scale-horiz-decr': .15, 'nose/nose-point-up': .2, 'cheek/*-cheek-volume-incr': .35, 'mouth/mouth-scale-horiz-incr': .3, 'mouth/mouth-upperlip-volume-incr': .2, 'eyes/*-eye-corner2-up': .2, 'eyes/*-eye-bag-incr': .2},
    wear=W('female_elegantsuit01', 'ch_steph_cloth', 'ponytail01', 'eyebrow002', shoes=None, lash='eyelashes02'), hair=((.26, .15, .085), .6), cloth=dict(shirt=(.50, .22, .17), jacket=(.2, .2, .22), solid=True)),
 'denise': dict(tall=1.64, sex='female', age=54, race=dict(caucasian=1), muscle=.45, weight=.62, height=.45, skin='middleage_caucasian_female', skin2=('old_caucasian_female', .35), eyes='blue', ruddy=.07,
    face={'head/head-oval': .3, 'head/head-fat-incr': .2, 'nose/nose-hump-incr': .2, 'chin/chin-width-incr': .2, 'mouth/mouth-laugh-lines-in': .5, 'mouth/mouth-dimples-in': .5, 'eyes/*-eye-bag-incr': .3, 'cheek/*-cheek-bones-incr': .3},
    wear=W('female_elegantsuit01', 'ch_denise_cloth', 'short02', 'eyebrow004', shoes=None), hair=((.44, .34, .22), .4), cloth=dict(shirt=(.80, .74, .62), jacket=(.2, .22, .3), solid=True)),
}
