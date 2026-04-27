import { randomInspiration } from './word-lists';
import { invoke, invokeStream } from './model';
import yaml from 'js-yaml';

// Strip markdown code fences (```yaml ... ``` or ``` ... ```) if the LLM wraps its output in them
function stripYamlFence(content: string): string {
  return content.replace(/^```(?:yaml)?\s*\n?/, '').replace(/\n?```\s*$/, '');
}

// Generates a random item that might be found in a scrapyard.
export const generateItems = async function (itemCount: number): Promise<any> {
  const randomItems: string[] = [];
  const brokenessLevels: string[] = [];

  for (var itemNumber = 0; itemNumber < itemCount; itemNumber++) {
    const item = randomInspiration();
    if (item) {
      randomItems.push(item);
      const brokeness = Math.floor(Math.random() * 100);
      brokenessLevels.push(`${brokeness}%`);
    }
  }

  const prompt = {
    system: [
      {
        "text": `
          You are running a dispenser that taps into a dimension full of discarded items.
          Your responses must be in YAML format between two <RESULT> tags, with the following fields:

          story: A tiny story about the item flying out of the dispenser
          items: An array (length 1) with one object describing the item, including:
            name: a descriptive name for the item, with fake brand names and model numbers where appropriate
            weight: Include unit (e.g., "2.5 kg")
            value: A positive integer, representing its in-world value.
            description: 2–3 flavorful sentences about the item's current state and past usage
            color: human readable
            icon: short description of item appearance
            materials: array of material types (e.g., ["Ceramic", "Metal"])
            damage: A short description of damaged or missing parts
            skills: array of length 1 to 3 depending on item usefulness, each containing:
              name: Verb-like action performed by this item on another item, capitalized (e.g., "Absorb", "Deploy", "Smash")
              description: Corny, adventurous, describes how the verb is performed on it's target
              targets: Number of targets. Either 0 (targets self), 1 (targets one other item), or 2 (joins two other items)
                  
          `
      },
      {
        "cachePoint": {
          "type": "default"
        }
      }
    ],
    messages: [
      {
        role: 'user',
        content: [
          {
            text: `Generate a single item that might come out of the dispenser, drawing random inspiration from the following items: ${randomItems.map((item, i) => `${item} (${brokenessLevels[i]} damaged)`).join(', ')}`
          }
        ]
      }
    ]
  };

  const result = await invoke(prompt);
  if (!result) return null;

  const resultMatch = result.match(/<RESULT>([\s\S]*?)<\/RESULT>/);
  const resultContent = resultMatch ? resultMatch[1].trim() : result;
  return yaml.load(stripYamlFence(resultContent));
};

// The only properties that the LLM should be seeing.
function filterItemProperties(item) {
  return {
    id: item.id,
    name: item.name,
    weight: item.weight,
    value: item.value,
    description: item.description,
    color: item.color,
    icon: item.icon,
    materials: item.materials,
    damage: item.damage,
    skills: item.skills
  }
}

// Maps original IDs to short letter IDs (a, b, c, etc.)
// This is an optimization to save token in the LLM. No need to send
// full GUID's through the LLM.
function createIdMapping(toolItem: any, targetItems: any[]): { idToShortId: Record<string, string>, shortIdToId: Record<string, string> } {
  const idToShortId: Record<string, string> = {};
  const shortIdToId: Record<string, string> = {};

  // Start with lowercase letters
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  let letterIndex = 0;

  // Map tool item ID first
  if (toolItem && toolItem.id) {
    const shortId = letters[letterIndex++];
    idToShortId[toolItem.id] = shortId;
    shortIdToId[shortId] = toolItem.id;
  }

  // Map target item IDs
  if (targetItems && targetItems.length) {
    for (const item of targetItems) {
      if (item && item.id && !idToShortId[item.id]) {
        const shortId = letters[letterIndex++];
        idToShortId[item.id] = shortId;
        shortIdToId[shortId] = item.id;
      }
    }
  }

  return { idToShortId, shortIdToId };
}

// Replace original IDs with short IDs in an item
function replaceWithShortIds(item: any, idToShortId: Record<string, string>): any {
  if (!item) return item;

  const newItem = { ...item };
  if (newItem.id && idToShortId[newItem.id]) {
    newItem.id = idToShortId[newItem.id];
  }

  return newItem;
}

// Replace short IDs with original IDs in an item
function replaceWithOriginalIds(item: any, shortIdToId: Record<string, string>): any {
  if (!item) return item;

  const newItem = { ...item };
  if (newItem.id && shortIdToId[newItem.id]) {
    newItem.id = shortIdToId[newItem.id];
  }

  return newItem;
}

// Appraise an item to determine its market value
export const appraiseItem = async function (item: any): Promise<any> {
  // Filter item properties to only include what's needed for appraisal
  const itemToAppraise = filterItemProperties(item);

  const prompt = {
    system: [
      {
        "text": `
          You are an experienced appraiser in a fantasy crafting game.
          Your job is to evaluate items and determine their market value.
          
          You are very sensitive to the condition of items, and you treat
          the "value" field on the item as the maximum you would be willing
          to pay for the item if it was in perfect condition.

          You will be disappointed, and reduce your appraisal based
          on the following factors:
          - Material quality and rarity
          - Condition (damage level)
          - Utility (practicality of skills and functionality)
          - Some wiggle room for uniqueness and collectability
          
          Your responses must be in YAML format between two <RESULT> tags, with the following fields:
          
          appraisal:
            analysis: A brief, colorful analysis of the item (2-3 sentences)
            saleAmount: The amount of gold the appraiser is willing to pay
            happiness: A number between -100 and 100 indicating how happy/unhappy the appraiser is with the item
              # -100: Extremely disappointed, item is broken, worthless, or offensive
              # 0: Neutral, item is average
              # 100: Extremely excited, item is exceptional
        `
      },
      {
        "cachePoint": {
          "type": "default"
        }
      }
    ],
    messages: [
      {
        role: 'user',
        content: [
          {
            text: `Please appraise this item: ${JSON.stringify(itemToAppraise)}`
          }
        ]
      }
    ]
  };

  const result = await invoke(prompt);
  if (!result) return null;

  const resultMatch = result.match(/<RESULT>([\s\S]*?)<\/RESULT>/);
  const resultContent = resultMatch ? resultMatch[1].trim() : result;
  return yaml.load(stripYamlFence(resultContent));
};

// Interface for streaming skill use callbacks
export interface SkillStreamCallbacks {
  onStory?: (story: string) => void;
  onTool?: (tool: any) => void;
  onOutputItem?: (item: any) => void;
  onRemovedItemId?: (id: string) => void;
  onComplete?: (result: any) => void;
}

// Use one item's skill on one or more other items with streaming response
export const useSkillStream = async function (
  toolItem: any,
  skillIndex: any,
  targetItems: any,
  callbacks: SkillStreamCallbacks
): Promise<void> {
  // Create ID mappings for tool item and target items
  const { idToShortId, shortIdToId } = createIdMapping(toolItem, targetItems);

  // Create copies with short IDs
  const shortIdToolItem = replaceWithShortIds(filterItemProperties(toolItem), idToShortId);
  const shortIdTargetItems = targetItems.map(item => replaceWithShortIds(filterItemProperties(item), idToShortId));

  const prompt = {
    system: [
      {
        "text": `
            You are the reasonable DM of a casual dungeons and dragons game among friends.
            You are simulating the results of using a crafting skill.

            The tool item is the source of the skill. Consider the skill and the tool item's
            condition. Then think about what type of changes the skill could produce.
            The skill may produce changes to the tool item (such as durability loss)
            as well as changes to any given target items.

            Skills may be destructive or deconstructive. In this case they may destroy tools
            or target items to create new items, for example a destructive "Smash" skill may
            break an item into new pieces that represent broken parts of the item. A deconstructive
            skill like "Unscrew" skill might cleanly detach a component. A deconstructive
            skill like "Cut" might cut off part of an item. Prioritize removing entire named
            components of the target item, for example if smashing a "clock" it might produce
            "bent hands", "clock springs", and "clock face".

            Skills may join one item to another item, for example a "Glue" skill or "Screw"
            skill may attach two items to each other, yielding a single new item. Attempt
            to produce a coherent new item. For example it attaching a "spring" to a "board"
            that might produce a "mouse trap".

            Skills may change the properties of tools or target items, for example "Drill"
            might add a hole to an item, "Paint" might change its color,
            "Enchant" might infused it with magic.

            Skills may reveal new items, for example an "Open" skill might reveal a new item
            that was inside of an existing item, or a "Find" or "Identify" skill might
            discover some new aspect of a target object.
            
            You must structure your response using specific XML tags for each part:
            
            <STORY>A three to four sentence, first person perspective story about the skill being used on any targets, and the outcome</STORY>

            <ITEM>
            # YAML representation of a resulting item.
            # Use one ITEM tag per item. This includes
            # tools, target items, and any new items that result.
            # Include all required item properties
            </ITEM>

            <REMOVED_ITEM>itemId</REMOVED_ITEM> # An item that is removed must not have an ITEM tag.
            
            Items must have the following format:            
              id: You may change the values of any item property (except ID) if that seems realistic,
                  but ID's are immutable and may not be reused for
                  new items. New items get their own special ID "new-item".
              name: a descriptive name for the item, with fake brand names and model numbers where appropriate
              weight: Include unit (e.g., "2.5 kg")
              value: A positive integer. Successful crafting interactions increase value
              description: 2–3 flavorful sentences about the item's current state and past usage
              color: human readable
              icon: short description of item appearance
              materials: array of material types (e.g., ["Ceramic", "Metal"])
              damage: A short description of damaged or missing parts
              skills[] - length 1 to 3 depending on item state. Add skills to items if they have none, but exceed 5 skills.
                name: Verb-like action performed by this item on another item, capitalized (e.g., "Absorb", "Deploy", "Smash")
                description: Corny, adventurous, describes how the verb is performed on it's target
                targets: Number of targets. Either 0 (targets self), 1 (targets one other item), or 2 (joins two other items)
          `
      },
      {
        "cachePoint": {
          "type": "default"
        }
      }
    ],
    messages: [
      {
        role: 'user',
        content: [
          {
            text: `Tool Item: ${JSON.stringify(shortIdToolItem)}
                   Tool Skill Index: ${skillIndex}
                   Target Item(s): ${JSON.stringify(shortIdTargetItems)} `
          }
        ]
      }
    ]
  };

  // Buffers to accumulate partial XML tags
  let buffer = '';
  let storyContent = '';
  let toolContent = '';
  const outputItems: any[] = [];
  const removedItemIds: string[] = [];

  // Process each chunk as it arrives
  await invokeStream(prompt, (chunk) => {

    // Add the new chunk to our buffer
    buffer += chunk;

    // Process any complete XML tags in the buffer
    processBuffer();
  }, (fullResponse) => {
    // Process any remaining content in the buffer
    buffer += ' '; // Add a space to help with regex matching
    processBuffer(true);

    // Construct the final result object
    let result;
    try {
      result = {
        story: storyContent,
        tool: toolContent ? yaml.load(stripYamlFence(toolContent)) : null,
        outputItems: outputItems.map(item => yaml.load(stripYamlFence(item))),
        removedItemIds: removedItemIds
      };
    } catch (e) {
      console.error('Error parsing tool YAML:', e);
      if (callbacks.onComplete) {
        callbacks.onComplete({});
      }
      return;
    }

    // Convert short IDs back to original IDs
    if (result.tool) {
      result.tool = replaceWithOriginalIds(result.tool, shortIdToId);
    }

    if (result.outputItems && Array.isArray(result.outputItems)) {
      result.outputItems = result.outputItems.map(item =>
        replaceWithOriginalIds(item, shortIdToId)
      );
    }

    if (result.removedItemIds && Array.isArray(result.removedItemIds)) {
      result.removedItemIds = result.removedItemIds.map(id =>
        shortIdToId[id] || id
      );
    }

    // Call the completion callback with the final result
    if (callbacks.onComplete) {
      callbacks.onComplete(result);
    }
  });

  // Helper function to process the buffer for complete XML tags
  function processBuffer(isFinal = false) {
    // Process <STORY> tags
    let storyMatch;
    const storyRegex = /<STORY>([\s\S]*?)<\/STORY>/g;
    while ((storyMatch = storyRegex.exec(buffer)) !== null) {
      const story = storyMatch[1].trim();
      storyContent = story; // Store the story content
      if (callbacks.onStory) {
        callbacks.onStory(story);
      }
      // Remove the processed tag from the buffer
      buffer = buffer.replace(storyMatch[0], '');
    }

    // Process <ITEM> tags
    let itemMatch;
    const itemRegex = /<ITEM>([\s\S]*?)<\/ITEM>/g;
    while ((itemMatch = itemRegex.exec(buffer)) !== null) {
      const itemYaml = itemMatch[1].trim();
      outputItems.push(itemYaml); // Store the output item YAML
      if (callbacks.onOutputItem) {
        try {
          const item = yaml.load(stripYamlFence(itemYaml));
          // Convert short IDs back to original IDs before callback
          const itemWithOriginalIds = replaceWithOriginalIds(item, shortIdToId);
          callbacks.onOutputItem(itemWithOriginalIds);
        } catch (e) {
          console.error('Error parsing output item YAML:', e);
        }
      }
      // Remove the processed tag from the buffer
      buffer = buffer.replace(itemMatch[0], '');
    }

    // Process <REMOVED_ITEM> tags
    let removedMatch;
    const removedRegex = /<REMOVED_ITEM>(.*?)<\/REMOVED_ITEM>/g;
    while ((removedMatch = removedRegex.exec(buffer)) !== null) {
      const itemId = removedMatch[1].trim();
      removedItemIds.push(itemId); // Store the removed item ID
      if (callbacks.onRemovedItemId) {
        // Convert short ID back to original ID before callback
        const originalId = shortIdToId[itemId] || itemId;
        callbacks.onRemovedItemId(originalId);
      }
      // Remove the processed tag from the buffer
      buffer = buffer.replace(removedMatch[0], '');
    }

    // If this is the final processing and we still have content in the buffer,
    // try to extract any partial tags or remaining content
    if (isFinal && buffer.trim()) {
      console.log('Remaining buffer content:', buffer);
    }
  }
};

// Interface for streaming battle callbacks
export interface BattleStreamCallbacks {
  onMonster?: (monster: any) => void;
  onNarrativeChunk?: (chunk: string) => void;
  onOutcome?: (outcome: any) => void;
  onComplete?: () => void;
}

// Simulate a battle between a player's equipped items and an AI-generated monster
export const simulateBattleStream = async function (
  equippedItems: any[],
  callbacks: BattleStreamCallbacks
): Promise<void> {
  const filteredItems = equippedItems.map(filterItemProperties);

  // Calculate a rough power score from item values to calibrate monster difficulty
  const totalValue = filteredItems.reduce((sum, item) => sum + (item.value || 0), 0);

  const prompt = {
    system: [
      {
        text: `
          You are the dramatic narrator of an epic battle in a fantasy crafting game.
          A player has equipped their crafted items and sent their champion to fight a monster.

          Your job is to:
          1. Generate a monster that is appropriately challenging given the player's equipment
          2. Write a dramatic, entertaining battle narrative
          3. Determine the outcome based on the items' combined power, materials, and skills

          Structure your response using these XML tags in order:

          <MONSTER>
          # YAML describing the monster
          name: A creative monster name
          description: 2-3 sentences describing the monster's appearance and demeanor
          abilities:
            - A short description of one of its abilities
            - Another ability
          power_level: An integer 1-100 representing its strength
          weakness: A short description of what it's weak against
          </MONSTER>

          <BATTLE_NARRATIVE>
          Write a vivid, exciting 4-6 paragraph battle narrative in second person ("You charge forward...").
          Reference the specific items the player equipped and how they're used in combat.
          Build tension, describe the monster's attacks, and lead to the outcome.
          </BATTLE_NARRATIVE>

          <OUTCOME>
          # YAML describing the battle result
          result: win or lose
          reason: 1-2 sentences explaining why the player won or lost based on their equipment
          gold_reward: (only if result is win) An integer gold reward, scaled to monster difficulty
          loot:
            # (only if result is win) A new item dropped by the monster, in standard item format:
            name: Monster loot item name
            weight: e.g. "1.2 kg"
            value: A positive integer
            description: 2-3 sentences about this monster drop
            color: human readable color
            icon: short description of item appearance
            materials: [array, of, materials]
            damage: Any damage or wear on the item
            skills:
              - name: Verb skill name
                description: Corny adventurous description
                targets: 0, 1, or 2
          damage_taken:
            # (only if result is lose) Describe damage to each equipped item
            - itemId: the item's id
              damage: description of the new damage the item sustained
          </OUTCOME>
        `
      },
      {
        cachePoint: {
          type: 'default'
        }
      }
    ],
    messages: [
      {
        role: 'user',
        content: [
          {
            text: `The player's champion enters battle equipped with these items (combined value: ${totalValue}):
${JSON.stringify(filteredItems, null, 2)}

Generate the monster, battle narrative, and outcome.`
          }
        ]
      }
    ]
  };

  let buffer = '';
  let monsterContent = '';
  let narrativeContent = '';
  let outcomeContent = '';
  let inNarrative = false;

  await invokeStream(
    prompt,
    (chunk) => {
      buffer += chunk;

      // Stream narrative chunks in real-time as they arrive
      if (inNarrative) {
        const endTag = buffer.indexOf('</BATTLE_NARRATIVE>');
        if (endTag !== -1) {
          // Send the last bit of narrative before the closing tag
          const lastChunk = buffer.substring(0, endTag);
          if (lastChunk && callbacks.onNarrativeChunk) {
            narrativeContent += lastChunk;
            callbacks.onNarrativeChunk(lastChunk);
          }
          buffer = buffer.substring(endTag + '</BATTLE_NARRATIVE>'.length);
          inNarrative = false;
        } else {
          // Keep a small tail in the buffer to avoid splitting the closing tag
          const safeLength = buffer.length - '</BATTLE_NARRATIVE>'.length;
          if (safeLength > 0) {
            const safeChunk = buffer.substring(0, safeLength);
            narrativeContent += safeChunk;
            if (callbacks.onNarrativeChunk) {
              callbacks.onNarrativeChunk(safeChunk);
            }
            buffer = buffer.substring(safeLength);
          }
        }
        return;
      }

      processBattleBuffer();
    },
    () => {
      // Final pass
      buffer += ' ';
      processBattleBuffer(true);
      if (callbacks.onComplete) {
        callbacks.onComplete();
      }
    }
  );

  function processBattleBuffer(isFinal = false) {
    // Process <MONSTER> tag
    const monsterMatch = buffer.match(/<MONSTER>([\s\S]*?)<\/MONSTER>/);
    if (monsterMatch) {
      monsterContent = monsterMatch[1].trim();
      try {
        const monster = yaml.load(stripYamlFence(monsterContent));
        if (callbacks.onMonster) {
          callbacks.onMonster(monster);
        }
      } catch (e) {
        console.error('Error parsing monster YAML:', e);
      }
      buffer = buffer.replace(monsterMatch[0], '');
    }

    // Detect start of narrative
    const narrativeStart = buffer.indexOf('<BATTLE_NARRATIVE>');
    if (narrativeStart !== -1 && !inNarrative) {
      buffer = buffer.substring(narrativeStart + '<BATTLE_NARRATIVE>'.length);
      inNarrative = true;
      return;
    }

    // Process <OUTCOME> tag
    const outcomeMatch = buffer.match(/<OUTCOME>([\s\S]*?)<\/OUTCOME>/);
    if (outcomeMatch) {
      outcomeContent = outcomeMatch[1].trim();
      try {
        const outcome = yaml.load(stripYamlFence(outcomeContent));
        if (callbacks.onOutcome) {
          callbacks.onOutcome(outcome);
        }
      } catch (e) {
        console.error('Error parsing outcome YAML:', e);
      }
      buffer = buffer.replace(outcomeMatch[0], '');
    }

    if (isFinal && buffer.trim()) {
      console.log('Battle remaining buffer:', buffer);
    }
  }
};
