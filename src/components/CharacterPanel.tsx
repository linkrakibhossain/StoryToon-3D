import { Bookmark, Plus, Trash2, Users } from 'lucide-react';
import React, { useState } from 'react';
import {
  CLOTHING_COLOR_SWATCHES,
  OUTFIT_OPTIONS,
  SKIN_AND_FUR_SWATCHES,
  STORY_CAST_PRESETS,
} from '../data/presets';
import type {
  AccessoryType,
  CharacterConfig,
  CharacterGender,
  CharacterSpecies,
  FacialHair,
  HairStyle,
  SavedCastCombo,
} from '../types/studio';

interface CharacterPanelProps {
  library: CharacterConfig[];
  activeCast: CharacterConfig[];
  savedCombos: SavedCastCombo[];
  onSetCast: (cast: CharacterConfig[]) => void;
  onUpdateCastMember: (index: number, updated: CharacterConfig) => void;
  onAddToLibrary: (char: CharacterConfig) => void;
  onSaveCombo: (name: string) => void;
  onLoadCombo: (combo: SavedCastCombo) => void;
  onDeleteCombo: (id: string) => void;
}

const HAIR_OPTIONS: Array<{ value: HairStyle; label: string }> = [
  { value: 'parted_classic', label: 'Parted Classic' },
  { value: 'short_neat', label: 'Short Neat' },
  { value: 'curly_crop', label: 'Curly Crop' },
  { value: 'classic_bun', label: 'Classic Bun' },
  { value: 'braided', label: 'Braided' },
  { value: 'long_wavy', label: 'Long Wavy' },
  { value: 'bob_cut', label: 'Bob Cut' },
];

const ACCESSORY_OPTIONS: Array<{ value: AccessoryType; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'bow', label: 'Hair Bow' },
  { value: 'glasses', label: 'Glasses' },
  { value: 'hat', label: 'Sun Hat' },
  { value: 'dupatta_shawl', label: 'Dupatta / Shawl' },
];

export const CharacterPanel: React.FC<CharacterPanelProps> = ({
  library,
  activeCast,
  savedCombos,
  onSetCast,
  onUpdateCastMember,
  onAddToLibrary,
  onSaveCombo,
  onLoadCombo,
  onDeleteCombo,
}) => {
  const [speciesFilter, setSpeciesFilter] = useState<'all' | CharacterSpecies>('all');
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [comboNameInput, setComboNameInput] = useState('');
  const [showNewCharForm, setShowNewCharForm] = useState(false);

  // New Character builder state (strictly tiger, fox, or human)
  const [newSpecies, setNewSpecies] = useState<CharacterSpecies>('tiger');
  const [newGender, setNewGender] = useState<CharacterGender>('male');
  const [newName, setNewName] = useState('');

  const safeSlot = Math.min(selectedSlot, Math.max(0, activeCast.length - 1));
  const selectedChar = activeCast[safeSlot];

  const filteredLibrary = library.filter((c) =>
    speciesFilter === 'all' ? true : c.species === speciesFilter
  );

  const handleToggleCastMember = (char: CharacterConfig) => {
    const existingIdx = activeCast.findIndex((c) => c.id === char.id);
    if (existingIdx !== -1) {
      if (activeCast.length <= 1) return;
      const next = activeCast.filter((_, i) => i !== existingIdx);
      onSetCast(next);
      setSelectedSlot(0);
    } else if (activeCast.length < 4) {
      const next = [...activeCast, { ...char }];
      onSetCast(next);
      setSelectedSlot(next.length - 1);
    } else {
      // Replace currently selected slot if already at 4
      const next = [...activeCast];
      next[safeSlot] = { ...char };
      onSetCast(next);
    }
  };

  const handleCreateCustomChar = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName =
      newName.trim() ||
      `Custom ${newGender.replace('_', ' ')} ${newSpecies}`;
    const isHuman = newSpecies === 'human';
    const isChild = newGender === 'child_boy' || newGender === 'child_girl';
    const isFemale = newGender === 'female' || newGender === 'child_girl';

    const defaultOutfit = OUTFIT_OPTIONS[newSpecies][newGender][0].value;
    const created: CharacterConfig = {
      id: `custom-${Date.now()}`,
      name: cleanName,
      species: newSpecies,
      gender: newGender,
      roleLabel: `Custom ${newSpecies.charAt(0).toUpperCase() + newSpecies.slice(1)}`,
      bodyColor:
        newSpecies === 'tiger'
          ? '#F28C28'
          : newSpecies === 'fox'
            ? '#D95D24'
            : '#DDA37C',
      secondaryColor: isHuman ? '#1E293B' : '#FFF7EA',
      stripeOrAccentColor: '#2B1D14',
      outfitStyle: defaultOutfit,
      outfitPrimaryColor: isFemale ? '#D94F70' : '#2563EB',
      outfitSecondaryColor: '#F59E0B',
      hairStyle: isHuman ? (isFemale ? 'classic_bun' : 'parted_classic') : 'none',
      hairColor: '#1E1916',
      facialHair: 'none',
      accessory: 'none',
      scale: isChild ? 0.72 : isFemale ? 0.96 : 1.0,
      isCustom: true,
    };

    onAddToLibrary(created);
    if (activeCast.length < 4) {
      const next = [...activeCast, created];
      onSetCast(next);
      setSelectedSlot(next.length - 1);
    } else {
      onUpdateCastMember(safeSlot, created);
    }
    setNewName('');
    setShowNewCharForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Quick Story Pairs & Family Presets */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">
            Quick Story Casts
          </h2>
          <span className="text-xs text-slate-400">Up to 4 on stage</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {STORY_CAST_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                const chars = preset.characterIds
                  .map((id) => library.find((c) => c.id === id))
                  .filter((c): c is CharacterConfig => Boolean(c))
                  .map((c) => ({ ...c }));
                if (chars.length > 0) {
                  onSetCast(chars);
                  setSelectedSlot(0);
                }
              }}
              className="text-left px-3 py-2 rounded-lg bg-[#161B26] border border-white/10 hover:border-amber-500/60 transition-colors cursor-pointer"
            >
              <div className="text-xs font-semibold text-slate-100 truncate">
                {preset.label}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {preset.description}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Active Stage Cast */}
      <section className="space-y-2.5 pt-2 border-t border-white/10">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">
            On Stage ({activeCast.length}/4)
          </h2>
          <span className="text-xs text-slate-400">Select to customize</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {activeCast.map((member, idx) => {
            const isSel = idx === safeSlot;
            return (
              <div
                key={`${member.id}-${idx}`}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-colors ${
                  isSel
                    ? 'bg-amber-500/12 border-amber-500 text-slate-100'
                    : 'bg-[#161B26] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedSlot(idx)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span
                    className="w-3 h-3 rounded-sm shrink-0 border border-white/20"
                    style={{ backgroundColor: member.bodyColor }}
                  />
                  <span className="text-xs font-medium truncate">
                    {member.name}
                  </span>
                </button>
                {activeCast.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = activeCast.filter((_, i) => i !== idx);
                      onSetCast(next);
                      setSelectedSlot(0);
                    }}
                    className="text-slate-400 hover:text-rose-400 p-0.5 cursor-pointer shrink-0"
                    title="Remove from stage"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Character Customizer for Selected Slot */}
      {selectedChar && (
        <section className="space-y-3.5 pt-3 border-t border-white/10">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">
              Customize {selectedChar.name}
            </h3>
            <span className="text-xs text-slate-400">
              {selectedChar.species.charAt(0).toUpperCase() +
                selectedChar.species.slice(1)}{' '}
              · {selectedChar.gender.replace('_', ' ')}
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400 block">Character Name</label>
            <input
              type="text"
              value={selectedChar.name}
              onChange={(e) =>
                onUpdateCastMember(safeSlot, {
                  ...selectedChar,
                  name: e.target.value,
                })
              }
              className="w-full px-3 py-1.5 rounded-lg bg-[#0B0E14] border border-white/10 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400 block">
              {selectedChar.species === 'human' ? 'Skin Tone' : 'Fur Coat Color'}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {SKIN_AND_FUR_SWATCHES[selectedChar.species].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() =>
                    onUpdateCastMember(safeSlot, {
                      ...selectedChar,
                      bodyColor: hex,
                    })
                  }
                  className={`w-6 h-6 rounded-md border transition-transform cursor-pointer ${
                    selectedChar.bodyColor.toLowerCase() === hex.toLowerCase()
                      ? 'border-white scale-110'
                      : 'border-white/20 hover:scale-105'
                  }`}
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400 block">Outfit Style</label>
            <select
              value={selectedChar.outfitStyle}
              onChange={(e) =>
                onUpdateCastMember(safeSlot, {
                  ...selectedChar,
                  outfitStyle: e.target.value as CharacterConfig['outfitStyle'],
                })
              }
              className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
            >
              {OUTFIT_OPTIONS[selectedChar.species][selectedChar.gender].map(
                (opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 block">
                Primary Clothing
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CLOTHING_COLOR_SWATCHES.slice(0, 8).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      onUpdateCastMember(safeSlot, {
                        ...selectedChar,
                        outfitPrimaryColor: hex,
                      })
                    }
                    className={`w-5 h-5 rounded border cursor-pointer ${
                      selectedChar.outfitPrimaryColor.toLowerCase() ===
                      hex.toLowerCase()
                        ? 'border-white ring-1 ring-amber-400'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 block">
                Accent / Trousers
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CLOTHING_COLOR_SWATCHES.slice(2, 10).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      onUpdateCastMember(safeSlot, {
                        ...selectedChar,
                        outfitSecondaryColor: hex,
                      })
                    }
                    className={`w-5 h-5 rounded border cursor-pointer ${
                      selectedChar.outfitSecondaryColor.toLowerCase() ===
                      hex.toLowerCase()
                        ? 'border-white ring-1 ring-amber-400'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          {selectedChar.species === 'human' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 block">Hairstyle</label>
                <select
                  value={selectedChar.hairStyle}
                  onChange={(e) =>
                    onUpdateCastMember(safeSlot, {
                      ...selectedChar,
                      hairStyle: e.target.value as HairStyle,
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  {HAIR_OPTIONS.map((h) => (
                    <option key={h.value} value={h.value}>
                      {h.label}
                    </option>
                  ))}
                </select>
              </div>

              {selectedChar.gender === 'male' ? (
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 block">
                    Facial Hair
                  </label>
                  <select
                    value={selectedChar.facialHair}
                    onChange={(e) =>
                      onUpdateCastMember(safeSlot, {
                        ...selectedChar,
                        facialHair: e.target.value as FacialHair,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="none">Clean Shaven</option>
                    <option value="mustache">Mustache</option>
                    <option value="neat_beard">Neat Beard</option>
                  </select>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 block">
                    Accessory
                  </label>
                  <select
                    value={selectedChar.accessory}
                    onChange={(e) =>
                      onUpdateCastMember(safeSlot, {
                        ...selectedChar,
                        accessory: e.target.value as AccessoryType,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {ACCESSORY_OPTIONS.map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {selectedChar.species !== 'human' && (
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 block">Accessory</label>
              <select
                value={selectedChar.accessory}
                onChange={(e) =>
                  onUpdateCastMember(safeSlot, {
                    ...selectedChar,
                    accessory: e.target.value as AccessoryType,
                  })
                }
                className="w-full px-3 py-1.5 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {ACCESSORY_OPTIONS.filter(
                  (a) => a.value !== 'dupatta_shawl'
                ).map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </section>
      )}

      {/* Save Favorite Combination */}
      <section className="space-y-2.5 pt-3 border-t border-white/10">
        <h3 className="text-sm font-semibold text-slate-100">
          Saved Favorite Combinations
        </h3>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Combo name (e.g. Village Couple)"
            value={comboNameInput}
            onChange={(e) => setComboNameInput(e.target.value)}
            className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
          />
          <button
            type="button"
            onClick={() => {
              const label =
                comboNameInput.trim() ||
                activeCast.map((c) => c.name.split(' ')[0]).join(' & ');
              onSaveCombo(label);
              setComboNameInput('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-400" />
            <span>Save Combo</span>
          </button>
        </div>

        {savedCombos.length > 0 && (
          <div className="space-y-1.5">
            {savedCombos.map((combo) => (
              <div
                key={combo.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#161B26] border border-white/10"
              >
                <button
                  type="button"
                  onClick={() => onLoadCombo(combo)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer hover:text-amber-300"
                >
                  <Users className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-xs font-medium truncate">
                    {combo.name}
                  </span>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    · {combo.characters.length} chars
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCombo(combo.id)}
                  className="text-slate-500 hover:text-rose-400 p-0.5 cursor-pointer"
                  title="Delete saved combo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Expandable Character Library */}
      <section className="space-y-3 pt-3 border-t border-white/10">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-100">
            Character Library
          </h3>
          <button
            type="button"
            onClick={() => setShowNewCharForm((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showNewCharForm ? 'Close' : 'Add Character'}</span>
          </button>
        </div>

        {showNewCharForm && (
          <form
            onSubmit={handleCreateCustomChar}
            className="p-3 rounded-lg bg-[#161B26] border border-amber-500/30 space-y-2.5"
          >
            <div className="text-xs font-semibold text-amber-300">
              Add Family Member or Variant
            </div>
            <input
              type="text"
              placeholder="Character name (e.g. Grandma Tiger)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-[#0B0E14] border border-white/10 text-xs text-slate-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newSpecies}
                onChange={(e) =>
                  setNewSpecies(e.target.value as CharacterSpecies)
                }
                className="px-2 py-1.5 rounded bg-[#0B0E14] border border-white/10 text-xs text-slate-100"
              >
                <option value="tiger">Tiger</option>
                <option value="fox">Fox</option>
                <option value="human">Human</option>
              </select>
              <select
                value={newGender}
                onChange={(e) =>
                  setNewGender(e.target.value as CharacterGender)
                }
                className="px-2 py-1.5 rounded bg-[#0B0E14] border border-white/10 text-xs text-slate-100"
              >
                <option value="male">Adult Male</option>
                <option value="female">Adult Female</option>
                <option value="child_boy">Boy / Cub</option>
                <option value="child_girl">Girl / Cub</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-1.5 rounded bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 cursor-pointer"
            >
              Save to Library & Stage
            </button>
          </form>
        )}

        {/* Species Filter Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0B0E14] border border-white/10">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'tiger', label: 'Tigers' },
              { id: 'fox', label: 'Foxes' },
              { id: 'human', label: 'Humans' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSpeciesFilter(f.id)}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                speciesFilter === f.id
                  ? 'bg-[#1E2534] text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
          {filteredLibrary.map((char) => {
            const onStage = activeCast.some((c) => c.id === char.id);
            return (
              <button
                key={char.id}
                type="button"
                onClick={() => handleToggleCastMember(char)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  onStage
                    ? 'bg-amber-500/10 border-amber-500/60'
                    : 'bg-[#161B26] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/20"
                    style={{ backgroundColor: char.bodyColor }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {char.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {char.roleLabel}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-medium text-amber-400 whitespace-nowrap shrink-0">
                  {onStage ? 'On Stage' : '+ Add'}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
