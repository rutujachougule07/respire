const guessEquipment = (name) => {
  const n = name.toLowerCase();
  if (n.includes('barbell') || n.includes('deadlift') || n.includes('rack pull') || n.includes('clean')) return 'Barbell';
  if (n.includes('dumbbell')) return 'Dumbbell';
  if (n.includes('cable') || n.includes('pulldown') || n.includes('face pull')) return 'Cable';
  if (n.includes('machine') || n.includes('pec deck') || n.includes('smith')) return 'Machine';
  if (n.includes('kettlebell')) return 'Kettlebell';
  if (n.includes('push-up') || n.includes('pull-up') || n.includes('chin-up') || n.includes('dip') || n.includes('burpee') || n.includes('bear crawl') || n.includes('extension')) return 'Bodyweight';
  return 'Functional';
};

const RAW_EXERCISES = [
  // Chest Exercises (20)
  { muscleGroup: 'Chest', name: 'Barbell Bench Press' },
  { muscleGroup: 'Chest', name: 'Incline Barbell Bench Press' },
  { muscleGroup: 'Chest', name: 'Decline Barbell Bench Press' },
  { muscleGroup: 'Chest', name: 'Dumbbell Bench Press' },
  { muscleGroup: 'Chest', name: 'Incline Dumbbell Press' },
  { muscleGroup: 'Chest', name: 'Decline Dumbbell Press' },
  { muscleGroup: 'Chest', name: 'Dumbbell Fly' },
  { muscleGroup: 'Chest', name: 'Incline Dumbbell Fly' },
  { muscleGroup: 'Chest', name: 'Cable Chest Fly' },
  { muscleGroup: 'Chest', name: 'Low Cable Fly' },
  { muscleGroup: 'Chest', name: 'High Cable Fly' },
  { muscleGroup: 'Chest', name: 'Pec Deck Machine Fly' },
  { muscleGroup: 'Chest', name: 'Chest Press Machine' },
  { muscleGroup: 'Chest', name: 'Incline Chest Press Machine' },
  { muscleGroup: 'Chest', name: 'Push-Ups' },
  { muscleGroup: 'Chest', name: 'Wide Grip Push-Ups' },
  { muscleGroup: 'Chest', name: 'Diamond Push-Ups' },
  { muscleGroup: 'Chest', name: 'Decline Push-Ups' },
  { muscleGroup: 'Chest', name: 'Incline Push-Ups' },
  { muscleGroup: 'Chest', name: 'Chest Dips' },

  // Full Body / Functional Exercises (12)
  { muscleGroup: 'Full Body', name: 'Burpees' },
  { muscleGroup: 'Full Body', name: 'Kettlebell Swings' },
  { muscleGroup: 'Full Body', name: 'Thrusters' },
  { muscleGroup: 'Full Body', name: 'Clean and Press' },
  { muscleGroup: 'Full Body', name: 'Power Clean' },
  { muscleGroup: 'Full Body', name: 'Box Jumps' },
  { muscleGroup: 'Full Body', name: 'Battle Rope Slams' },
  { muscleGroup: 'Full Body', name: 'Sled Push' },
  { muscleGroup: 'Full Body', name: 'Sled Pull' },
  { muscleGroup: 'Full Body', name: 'Turkish Get-Up' },
  { muscleGroup: 'Full Body', name: 'Medicine Ball Slams' },
  { muscleGroup: 'Full Body', name: 'Bear Crawls' },

  // Back Exercises (23)
  { muscleGroup: 'Back', name: 'Deadlift' },
  { muscleGroup: 'Back', name: 'Conventional Deadlift' },
  { muscleGroup: 'Back', name: 'Romanian Deadlift' },
  { muscleGroup: 'Back', name: 'Sumo Deadlift' },
  { muscleGroup: 'Back', name: 'Barbell Bent Over Row' },
  { muscleGroup: 'Back', name: 'T-Bar Row' },
  { muscleGroup: 'Back', name: 'One Arm Dumbbell Row' },
  { muscleGroup: 'Back', name: 'Seated Cable Row' },
  { muscleGroup: 'Back', name: 'Close Grip Cable Row' },
  { muscleGroup: 'Back', name: 'Wide Grip Cable Row' },
  { muscleGroup: 'Back', name: 'Lat Pulldown' },
  { muscleGroup: 'Back', name: 'Wide Grip Lat Pulldown' },
  { muscleGroup: 'Back', name: 'Close Grip Lat Pulldown' },
  { muscleGroup: 'Back', name: 'Reverse Grip Lat Pulldown' },
  { muscleGroup: 'Back', name: 'Pull-Ups' },
  { muscleGroup: 'Back', name: 'Chin-Ups' },
  { muscleGroup: 'Back', name: 'Assisted Pull-Ups' },
  { muscleGroup: 'Back', name: 'Machine Row' },
  { muscleGroup: 'Back', name: 'Chest Supported Row' },
  { muscleGroup: 'Back', name: 'Straight Arm Pulldown' },
  { muscleGroup: 'Back', name: 'Back Extensions' },
  { muscleGroup: 'Back', name: 'Hyperextensions' },
  { muscleGroup: 'Back', name: 'Rack Pulls' },

  // Shoulder Exercises (18)
  { muscleGroup: 'Shoulders', name: 'Barbell Overhead Press' },
  { muscleGroup: 'Shoulders', name: 'Seated Dumbbell Shoulder Press' },
  { muscleGroup: 'Shoulders', name: 'Standing Dumbbell Shoulder Press' },
  { muscleGroup: 'Shoulders', name: 'Arnold Press' },
  { muscleGroup: 'Shoulders', name: 'Machine Shoulder Press' },
  { muscleGroup: 'Shoulders', name: 'Dumbbell Lateral Raise' },
  { muscleGroup: 'Shoulders', name: 'Cable Lateral Raise' },
  { muscleGroup: 'Shoulders', name: 'Front Dumbbell Raise' },
  { muscleGroup: 'Shoulders', name: 'Barbell Front Raise' },
  { muscleGroup: 'Shoulders', name: 'Plate Front Raise' },
  { muscleGroup: 'Shoulders', name: 'Rear Delt Fly' },
  { muscleGroup: 'Shoulders', name: 'Reverse Pec Deck Fly' },
  { muscleGroup: 'Shoulders', name: 'Bent Over Dumbbell Raise' },
  { muscleGroup: 'Shoulders', name: 'Face Pulls' },
  { muscleGroup: 'Shoulders', name: 'Upright Row' },
  { muscleGroup: 'Shoulders', name: 'Barbell Shrugs' },
  { muscleGroup: 'Shoulders', name: 'Dumbbell Shrugs' },
  { muscleGroup: 'Shoulders', name: 'Smith Machine Shrugs' },
];

export const DEFAULT_EXERCISES = RAW_EXERCISES.map((item) => {
  const slug = item.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const equipment = guessEquipment(item.name);
  return {
    id: `ex_${item.muscleGroup.toLowerCase().replace(/\s+/g, '_')}_${slug}`,
    name: item.name,
    muscleGroup: item.muscleGroup,
    equipment,
    equipmentType: equipment,
    description: `${item.name} targeting ${item.muscleGroup}.`,
    imageUrl: '',
    isActive: true,
    status: 'Active',
  };
});
