// frontend/src/contracts/WeatherOracleABI.js
// ABI for the WeatherOracle contract - extracted essential functions and events

const WeatherOracleABI = [
  // Events
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "bytes32", name: "requestId", type: "bytes32" },
      { indexed: false, internalType: "string", name: "city", type: "string" },
      { indexed: true, internalType: "address", name: "requester", type: "address" },
    ],
    name: "WeatherRequested",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "bytes32", name: "requestId", type: "bytes32" },
      { indexed: false, internalType: "string", name: "city", type: "string" },
      { indexed: false, internalType: "int256", name: "temperature", type: "int256" },
      { indexed: false, internalType: "string", name: "description", type: "string" },
      { indexed: false, internalType: "uint256", name: "timestamp", type: "uint256" },
    ],
    name: "WeatherReported",
    type: "event",
  },

  // Functions
  {
    inputs: [{ internalType: "string", name: "_city", type: "string" }],
    name: "requestWeather",
    outputs: [{ internalType: "bytes32", name: "requestId", type: "bytes32" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "bytes32", name: "_requestId", type: "bytes32" },
      { internalType: "string", name: "_city", type: "string" },
      { internalType: "int256", name: "_temperature", type: "int256" },
      { internalType: "string", name: "_description", type: "string" },
    ],
    name: "fulfillManually",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "bytes32", name: "_requestId", type: "bytes32" }],
    name: "getWeatherReport",
    outputs: [
      {
        components: [
          { internalType: "string", name: "city", type: "string" },
          { internalType: "int256", name: "temperature", type: "int256" },
          { internalType: "string", name: "description", type: "string" },
          { internalType: "uint256", name: "timestamp", type: "uint256" },
          { internalType: "address", name: "requester", type: "address" },
          { internalType: "bool", name: "fulfilled", type: "bool" },
        ],
        internalType: "struct WeatherOracle.WeatherReport",
        name: "",
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getTotalRequests",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getTotalFulfilled",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getAllRequestIds",
    outputs: [{ internalType: "bytes32[]", name: "", type: "bytes32[]" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "owner",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "weatherApiUrl",
    outputs: [{ internalType: "string", name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getFee",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getLinkTokenAddress",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getOracleAddress",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getJobId",
    outputs: [{ internalType: "bytes32", name: "", type: "bytes32" }],
    stateMutability: "view",
    type: "function",
  },

  // Receive
  { stateMutability: "payable", type: "receive" },
];

export default WeatherOracleABI;
