"""Poly Haven models that ship, with texture resolution."""
MODELS = {m: r for r, ms in {
 1024: 'vintage_electric_kettle electric_stove sofa_03 portable_generator retro_multimeter mid_century_lounge_chair tool_cart cassette_player classic_laptop',
 512: '''sledgehammer_01 covered_car modular_electricity_poles wall_clock korean_fire_extinguisher_01 mounted_fluorescent_lights power_box_01
 utility_box_01 utility_box_02 cardboard_box_01 metal_toolbox metal_tool_chest russian_food_cans_01 desk_lamp_arm_01 metal_office_desk metal_stool_01 metal_stool_02 round_wooden_table_01
 painted_wooden_chair_01 painted_wooden_nightstand drawer_cabinet throw_pillows_01 pot_enamel_01 brass_pan_01 wooden_cutting_board potted_plant_04 book_encyclopedia_set_01 binder_notebook office_notepads
 clipboard stationery_supplies rubber_boots industrial_wall_lamp hanging_industrial_lamp fire_alarm metal_trash_can plastic_crate_01 wooden_crate_02 metal_jerrycan propane_tank wooden_ladder_02
 alarm_clock_01 screwdrivers_02 vintage_suitcase plastic_thermos all_purpose_cleaner medical_box wooden_broom fancy_picture_frame_01 modern_wooden_cabinet side_table_01 vintage_radio_transceiver
 old_bed_frame trashbag Shelf_01 garden_gloves_01 modified_thermos SchoolChair_01 worn_metal_rack jug_01'''}.items() for m in ms.split()}
# desaturate / multiply, to pull scans into the game's palette
RECOLOR = {
 'sofa_03': (.55, (.85, .8, .72)), 'throw_pillows_01': (.45, (.8, .72, .62)), 'covered_car': (.4, (1.3, 1.35, 1.45)), 'all_purpose_cleaner': (.5, (.8, .85, .8)),
 'plastic_crate_01': (.6, (.8, .8, .8)), 'round_wooden_table_01': (.8, (1.25, 1.15, 1.0)), 'desk_lamp_arm_01': (.35, (.5, .62, .55)), 'drawer_cabinet': (.7, (.8, .75, .7)),
 'vintage_electric_kettle': (.7, (1, 1, .97)), 'painted_wooden_chair_01': (.5, (.75, .73, .66)), 'side_table_01': (.7, (.7, .64, .58)), 'medical_box': (.8, (1, 1, 1)),
}
