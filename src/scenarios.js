// All names, incidents, units, limits and signals are invented for this game.
// Each case gives the player two independent ways to test an explanation.
export const CREW = {
  maya: {
    name: 'Maya Chen',
    role: 'Shift lead',
    line: 'I’ll walk you through the hold. Show me what the measurements tell you.',
  },
  luis: {
    name: 'Luis Ortega',
    role: 'Line technician',
    line: 'I was at the station when it stopped. Ask me about the last few cars.',
  },
}

export const cases = [
  {
    id: 'roof',
    title: 'The third roof',
    dept: 'Dimensional quality',
    level: 1,
    unit: 'Y–0428',
    line: '“That’s the third roof in a row. What are we missing?”',
    brief:
      'Three Model Ys just failed the roof check. Decide whether the fault travels with the car or stays at Station 04.',
    opening: 'Another roof alarm. We’ve held all three cars. Is it the glass or the scanner?',
    readings: [
      ['Roof offset', '+3.4 mm', '+0.3 mm'],
      ['Cycle time', '82 s', '58 s'],
      ['Held cars', '3', '0'],
    ],
    trend: [0.24, 0.31, 0.29, 0.33, 0.3, 0.27, 0.82, 0.86, 0.84],
    limit: 0.56,
    items: [
      [
        'roof',
        'Roof glass',
        'Independent gauge',
        'The hand gauge reads +0.3 mm. The roof is inside this case’s ±1.0 mm band.',
        'Independent check',
        true,
      ],
      [
        'probe',
        'Optical probe',
        'Reference block',
        'The scanner reads +3.1 mm on a zero block. The error is present without a car.',
        'Reference failed',
        true,
      ],
      [
        'terminal',
        'Station log',
        'Alarm history',
        'Three consecutive failures, each between +3.2 and +3.5 mm. A calibration check was due at shift change.',
        'Repeated offset',
      ],
      [
        'vehicle',
        'Build record',
        'Glass lot',
        'The three cars used panels from two different lots. No shared material alert.',
        'Mixed lots',
      ],
    ],
    luis: [
      'It started right after a tooling change. The last car before that read fine.',
      'The manual gauge is independent. The left arm checks the same reference before every batch.',
      'All three cars are still here. Nobody has released them.',
    ],
    guidance: [
      'Start with a measurement that doesn’t use the scanner.',
      'Check the scanner against something with a known value.',
      'A shared offset on a known block points back to the tool.',
    ],
    choices: [
      [
        'Replace all three glass panels',
        'That treats the alarm as a confirmed defect. The independent measurement tells a different story.',
      ],
      [
        'Request scanner calibration',
        'Quality recalibrated the probe. The reference now reads zero.',
        'Recheck all three roofs',
      ],
      [
        'Clear the alarm and move on',
        'The same error may affect the next car. Keep the hold while the cause is unresolved.',
      ],
    ],
    result:
      'The probe had drifted. The independent gauge and the reference block separated a tool error from a glass defect.',
    proof: 'All three roofs now read within ±0.4 mm. Quality signed off on the batch.',
  },
  {
    id: 'torque',
    title: 'Four out of five',
    dept: 'Wheel assembly',
    level: 1,
    unit: 'Y–0512',
    line: '“Five fasteners. I’ve only got four records.”',
    brief:
      'A left-front wheel has no complete fastening record. Establish what can be proven before the vehicle moves.',
    opening: 'The wheel looks finished. The trace doesn’t. Can you tell me what’s missing?',
    readings: [
      ['Saved traces', '4 / 5', '5 / 5'],
      ['Tool link', '100%', '100%'],
      ['Retries', '2', '0'],
    ],
    trend: [0.3, 0.34, 0.32, 0.36, 0.28, 0.31, 0.88, 0.36, 0.88],
    limit: 0.65,
    items: [
      [
        'wheel',
        'Front wheel',
        'Match positions',
        'Five fasteners are present. Position 5 has no linked acceptance mark. Appearance alone cannot verify it.',
        'Unverified position',
        true,
      ],
      [
        'terminal',
        'Tool history',
        'Stored curves',
        'Positions 1–4 have accepted curves. Position 5 shows two interrupted cycles and no accepted result.',
        'Trace 5 missing',
        true,
      ],
      [
        'probe',
        'Scanner',
        'Tool connection',
        'The scanner has stayed online. No packets are waiting for a retry.',
        'Online',
      ],
      [
        'vehicle',
        'Build record',
        'Wheel part ID',
        'The fitted wheel matches the build order and supplier lot.',
        'Match',
      ],
    ],
    luis: [
      'The tool cut out twice at the last position.',
      'I can see all five heads. I can’t vouch for the fifth result.',
      'The car is blocked here, and the fastening team is available.',
    ],
    guidance: [
      'Find the exact position at the wheel.',
      'Look at the stored fastening curves.',
      'Request a verified fastening cycle. A visual check is not enough.',
    ],
    choices: [
      [
        'Request a verified rework cycle',
        'The fastening team completed an approved rework cycle and attached a new trace.',
        'Validate all five traces',
      ],
      ['Accept the wheel on appearance', 'Seeing a fastener does not establish that a cycle passed.'],
      ['Replace the scanner', 'The link is up. A new scanner won’t supply a missing fastening result.'],
    ],
    result:
      'Position 5 had no accepted trace. A new, verified cycle supplied evidence that visual inspection could not.',
    proof: 'All five positions now have accepted curves against this unit ID.',
  },

  {
    id: 'identity',
    title: 'The duplicate',
    dept: 'Traceability',
    level: 2,
    unit: 'Y–0621',
    line: '“Two cars just checked in with the same ID.”',
    brief: 'The line has two check-ins for Y–0621, seconds apart. Work out which records can still be trusted.',
    opening:
      'The system says this car is in two places. We need a clean identity trail before either one can move.',
    readings: [
      ['Unique IDs', '1 / 2', '2 / 2'],
      ['Scan quality', '99%', '99%'],
      ['Held cars', '2', '0'],
    ],
    trend: [0.22, 0.24, 0.2, 0.3, 0.32, 0.85, 0.28, 0.85, 0.9],
    limit: 0.62,
    items: [
      [
        'terminal',
        'Event log',
        'Scan times',
        'The same ID was read at separate stations four seconds apart. Both scans came back clean.',
        'Two stations',
        true,
      ],
      [
        'probe',
        'Reader health',
        'Reference tag',
        'The reader correctly identifies both test tags on the first pass.',
        'Test passed',
      ],
      [
        'vehicle',
        'Body record',
        'Compare serials',
        'The body is stamped 0621. The other car is stamped 0622, but its carrier also says 0621.',
        'Carrier mismatch',
        true,
      ],
      [
        'rear',
        'Rear labels',
        'Option code',
        'The two cars have the same trim code. The paint and seats can’t distinguish them.',
        'Same trim',
      ],
    ],
    luis: [
      'Both carriers passed through the same label printer after a jam.',
      'The body serial stays with the car. The carrier label can be replaced.',
      'Both units are on hold. We can reconcile the pair together.',
    ],
    guidance: [
      'What do the event times tell you?',
      'Compare the body record with the removable label.',
      'Match both physical serials to their records under quality review.',
    ],
    choices: [
      ['Keep the most recent scan', 'The second scan does not tell you which physical car it represents.'],
      ['Replace the optical reader', 'The reference tags passed. A replacement won’t reconcile the IDs.'],
      [
        'Reconcile both carrier records',
        'Traceability matched both body serials to the build records and corrected the second carrier.',
        'Rescan the pair',
      ],
    ],
    result:
      'A reprinted carrier label duplicated an identity. Matching both permanent serials restored the link to the build records.',
    proof: 'Two separate scans now return two unique matches, with no duplicate events.',
  },
  {
    id: 'hatch',
    title: 'The high corner',
    dept: 'Panel fit',
    level: 2,
    unit: 'Y–0733',
    line: '“The liftgate closes. The left corner still sits high.”',
    brief:
      'The fit station has flagged a rear panel. Determine whether the reading is a false alarm or a real alignment problem.',
    opening: 'The left rear corner is reading high. Do we have a part issue, or another bad instrument?',
    readings: [
      ['Left corner', '+2.8 mm', '+0.4 mm'],
      ['Right corner', '+0.3 mm', '+0.3 mm'],
      ['Held cars', '1', '0'],
    ],
    trend: [0.3, 0.31, 0.3, 0.24, 0.22, 0.23, 0.25, 0.79, 0.79],
    limit: 0.53,
    items: [
      [
        'probe',
        'Optical probe',
        'Reference check',
        'The probe reads zero on the check fixture, before and after this car.',
        'Within band',
        true,
      ],
      [
        'vehicle',
        'Build record',
        'Part number',
        'The fitted liftgate matches the work order. No part substitution is recorded.',
        'Part matched',
      ],
      [
        'rear',
        'Liftgate',
        'Independent check',
        'Manual readings confirm +2.8 mm on the left and +0.3 mm on the right. The case limit is ±1.0 mm.',
        'Left side high',
        true,
      ],
      [
        'terminal',
        'Station log',
        'Fit history',
        'The last seven cars passed. Only this unit shows a repeated high reading.',
        'Single unit',
      ],
    ],
    luis: [
      'It latches on the first try, but the reflection breaks across the left seam.',
      'The reference fixture is available. So is the independent fit gauge.',
      'There’s space at the trim rework station.',
    ],
    guidance: [
      'Separate a probe problem from a body problem.',
      'Check the panel independently at the rear.',
      'When two independent readings agree, attend to the panel.',
    ],
    choices: [
      [
        'Route the car to fit rework',
        'The trim team corrected the alignment and returned the car to inspection.',
        'Repeat both fit checks',
      ],
      [
        'Recalibrate the probe',
        'The probe passes its reference check and agrees with the independent measurement.',
      ],
      ['Accept the functioning latch', 'A working latch does not prove both corners meet the fit standard.'],
    ],
    result:
      'The left side really was high. An independent fit check agreed with the probe and the reference was clean.',
    proof: 'After rework both corners pass the manual and optical checks.',
  },
  {
    id: 'delay',
    title: 'A minute behind',
    dept: 'Line controls',
    level: 3,
    unit: 'Y–0805',
    line: '“The board says we stopped. The station says we passed.”',
    brief:
      'The station is holding a car with a completed inspection. Find out why the release signal never arrived.',
    opening:
      'We’ve got a pass here and a hold on the board. Check the timestamps before we decide what happened.',
    readings: [
      ['Queue', '12', '0'],
      ['Report lag', '64 s', '1 s'],
      ['Local checks', '9 / 9', '9 / 9'],
    ],
    trend: [0.1, 0.18, 0.24, 0.39, 0.48, 0.54, 0.66, 0.73, 0.93],
    limit: 0.51,
    items: [
      [
        'terminal',
        'Line history',
        'Queue age',
        'Twelve signed records are waiting. The latest board update is 64 seconds old and names the preceding car.',
        'Stale record',
        true,
      ],
      [
        'vehicle',
        'Local record',
        'Confirm unit',
        'The local pass belongs to Y–0805. All nine inspections have accepted timestamps.',
        '9 of 9 passed',
        true,
      ],
      [
        'probe',
        'Reader status',
        'Connection check',
        'Both readers report the current ID with no failed scans.',
        'IDs match',
      ],
      [
        'wheel',
        'Wheel trace',
        'Check signature',
        'The wheel trace is valid, but accounts for only one of nine checks.',
        'Accepted',
      ],
    ],
    luis: [
      'It came on gradually. The board was a few seconds late, then half a minute.',
      'The local screen and the overhead board don’t update at the same time.',
      'The controls team can reconcile queued results without losing their signatures.',
    ],
    guidance: [
      'Look at the board’s last update and its unit ID.',
      'Check all local results for this specific car.',
      'Restore record delivery and wait for the matching acknowledgment.',
    ],
    choices: [
      ['Start all inspections over', 'More records will join the same backlog. The local data is complete.'],
      [
        'Request a queue reconciliation',
        'Controls restored delivery and matched each queued record to its original unit.',
        'Verify the release receipt',
      ],
      [
        'Release on the local pass alone',
        'The line has not acknowledged this unit. There is still a gap in the record.',
      ],
    ],
    result:
      'The dashboard was showing an earlier car. The backlog was reconciled without repeating or discarding inspections.',
    proof: 'The line and station now show the same nine records for Y–0805 and a matching release receipt.',
  },
]
