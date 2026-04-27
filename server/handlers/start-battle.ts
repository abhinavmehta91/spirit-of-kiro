import { ConnectionState, StartBattleMessage } from '../types';
import { getItemById, locationForItemId, createItem, updateItem } from '../state/item-store';
import { simulateBattleStream } from '../llm/prompts';
import { incrementPersonaDetail } from '../state/user-store';
import { ITEM_IMAGES_SERVICE_CONFIG } from '../config';
import { ServerWebSocket } from 'bun';
import { formatMessage } from '../utils/message';

interface StartBattleResponse {
  type: string;
  body?: any;
}

export default async function handleStartBattle(
  state: ConnectionState,
  data: StartBattleMessage,
  ws: ServerWebSocket
): Promise<StartBattleResponse> {
  if (!state.userId) {
    return { type: 'error', body: 'Authentication required' };
  }

  const { equippedItemIds } = data.body;

  if (!equippedItemIds || !Array.isArray(equippedItemIds) || equippedItemIds.length === 0) {
    return { type: 'error', body: '`equippedItemIds` must be a non-empty array' };
  }

  if (equippedItemIds.length > 3) {
    return { type: 'error', body: 'You can equip at most 3 items' };
  }

  try {
    // Verify all equipped items exist and belong to the user
    const equippedItems: any[] = [];
    for (const itemId of equippedItemIds) {
      const location = await locationForItemId(itemId);
      if (!location) {
        return { type: 'error', body: `Item ${itemId} not found` };
      }
      const [ownerUserId] = location.split(':');
      if (ownerUserId !== state.userId) {
        return { type: 'error', body: `Item ${itemId} does not belong to you` };
      }
      const item = await getItemById(itemId);
      if (!item) {
        return { type: 'error', body: `Item ${itemId} not found in database` };
      }
      equippedItems.push(item);
    }

    // Kick off the streaming battle simulation
    simulateBattleStream(equippedItems, {
      onMonster: (monster) => {
        ws.send(formatMessage('battle-monster', { monster }));
      },

      onNarrativeChunk: (chunk) => {
        ws.send(formatMessage('battle-narrative', { chunk }));
      },

      onOutcome: async (outcome) => {
        if (!outcome) return;

        if (outcome.result === 'win') {
          // Award gold
          let newGold: number | undefined;
          if (outcome.gold_reward && typeof outcome.gold_reward === 'number') {
            newGold = await incrementPersonaDetail(state.userId!, 'gold', outcome.gold_reward);
          }

          // Create loot item if provided
          let lootItem: any = null;
          if (outcome.loot) {
            const lootId = crypto.randomUUID();
            // Fetch an image for the loot
            try {
              const imageServiceUrl = `${ITEM_IMAGES_SERVICE_CONFIG.url}/image`;
              const description = outcome.loot.icon || outcome.loot.name;
              const response = await fetch(
                `${imageServiceUrl}?description=${encodeURIComponent(description)}`
              );
              if (response.ok) {
                const imageData = await response.json();
                outcome.loot.imageUrl = imageData.imageUrl;
              }
            } catch (err) {
              console.error('Error fetching loot image:', err);
            }

            lootItem = await createItem(lootId, state.userId!, outcome.loot, 'main');
          }

          ws.send(
            formatMessage('battle-outcome', {
              result: 'win',
              reason: outcome.reason,
              gold_reward: outcome.gold_reward,
              gold: newGold,
              loot: lootItem
            })
          );
        } else {
          // Apply damage to equipped items
          const damagedItems: any[] = [];
          if (outcome.damage_taken && Array.isArray(outcome.damage_taken)) {
            for (const dmg of outcome.damage_taken) {
              if (!dmg.itemId || !dmg.damage) continue;
              try {
                const updated = await updateItem(dmg.itemId, { damage: dmg.damage });
                damagedItems.push(updated);
              } catch (err) {
                console.error(`Error updating damage for item ${dmg.itemId}:`, err);
              }
            }
          }

          ws.send(
            formatMessage('battle-outcome', {
              result: 'lose',
              reason: outcome.reason,
              damagedItems
            })
          );
        }
      },

      onComplete: () => {
        ws.send(formatMessage('battle-done', {}));
      }
    });

    return {
      type: 'battle-started',
      body: { message: 'Battle results will be streamed via WebSocket' }
    };
  } catch (error) {
    console.error('Error starting battle:', error);
    return { type: 'error', body: 'Failed to start battle' };
  }
}
