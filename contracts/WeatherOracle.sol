// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@chainlink/contracts/src/v0.8/ChainlinkClient.sol";
import "@chainlink/contracts/src/v0.8/shared/access/ConfirmedOwner.sol";

/**
 * @title WeatherOracle
 * @author Lakshmi Prasanna Duvvu
 * @notice A decentralized weather data oracle using Chainlink Any API
 * @dev Implements ChainlinkClient for external API calls and stores weather reports on-chain.
 *      Emits events for The Graph subgraph indexing.
 */
contract WeatherOracle is ChainlinkClient, ConfirmedOwner {
    using Chainlink for Chainlink.Request;

    // ============ Errors ============
    error WeatherOracle__InsufficientLINK(uint256 required, uint256 available);
    error WeatherOracle__InvalidCity();
    error WeatherOracle__RequestNotFound(bytes32 requestId);
    error WeatherOracle__ZeroAddress();
    error WeatherOracle__EmptyJobId();
    error WeatherOracle__InvalidFee();

    // ============ Events ============
    event WeatherRequested(
        bytes32 indexed requestId,
        string city,
        address indexed requester
    );

    event WeatherReported(
        bytes32 indexed requestId,
        string city,
        int256 temperature,
        string description,
        uint256 timestamp
    );

    event OracleUpdated(address indexed oldOracle, address indexed newOracle);
    event JobIdUpdated(bytes32 oldJobId, bytes32 newJobId);
    event FeeUpdated(uint256 oldFee, uint256 newFee);
    event FundsWithdrawn(address indexed to, uint256 amount);

    // ============ Structs ============
    struct WeatherReport {
        string city;
        int256 temperature;
        string description;
        uint256 timestamp;
        address requester;
        bool fulfilled;
    }

    // ============ State Variables ============
    mapping(bytes32 => WeatherReport) public weatherReports;
    mapping(bytes32 => string) private requestIdToCity;
    mapping(bytes32 => address) private requestIdToRequester;

    bytes32[] public allRequestIds;
    
    bytes32 private s_jobId;
    uint256 private s_fee;
    string public weatherApiUrl;

    uint256 public totalRequests;
    uint256 public totalFulfilled;

    // ============ Constructor ============
    /**
     * @notice Initializes the WeatherOracle contract
     * @param _link Address of the LINK token contract
     * @param _oracle Address of the Chainlink oracle
     * @param _jobId Chainlink job ID for the Any API request
     * @param _fee Fee in LINK (in wei) required for each request
     * @param _weatherApiUrl Base URL for the weather API
     */
    constructor(
        address _link,
        address _oracle,
        bytes32 _jobId,
        uint256 _fee,
        string memory _weatherApiUrl
    ) ConfirmedOwner(msg.sender) {
        if (_link == address(0)) revert WeatherOracle__ZeroAddress();
        if (_oracle == address(0)) revert WeatherOracle__ZeroAddress();
        if (_jobId == bytes32(0)) revert WeatherOracle__EmptyJobId();

        setChainlinkToken(_link);
        setChainlinkOracle(_oracle);
        s_jobId = _jobId;
        s_fee = _fee;
        weatherApiUrl = _weatherApiUrl;
    }

    // ============ External Functions ============

    /**
     * @notice Requests weather data for a specific city via Chainlink
     * @param _city The city name to request weather data for
     * @return requestId The Chainlink request ID
     */
    function requestWeather(string memory _city) external returns (bytes32 requestId) {
        // Validate city input
        if (bytes(_city).length == 0) revert WeatherOracle__InvalidCity();

        // Check LINK balance
        uint256 linkBalance = LinkTokenInterface(chainlinkTokenAddress()).balanceOf(address(this));
        if (linkBalance < s_fee) {
            revert WeatherOracle__InsufficientLINK(s_fee, linkBalance);
        }

        // Build URL: e.g., https://api.openweathermap.org/data/2.5/weather?q=London&appid=KEY&units=metric
        string memory url = string(
            abi.encodePacked(weatherApiUrl, "?q=", _city, "&units=metric")
        );

        // Build Chainlink request
        Chainlink.Request memory req = buildChainlinkRequest(
            s_jobId,
            address(this),
            this.fulfill.selector
        );

        // Set the URL to perform the GET request on
        req.add("get", url);

        // Set the path to find the desired data in the API response
        // The response format: {"main":{"temp":20.5},"weather":[{"description":"clear sky"}],"name":"London"}
        // We request a concatenated response: "temperature|description"
        req.add("path", "main.temp");
        req.addInt("times", 100); // Multiply by 100 to preserve 2 decimal places as integer

        // Send the request
        requestId = sendChainlinkRequest(req, s_fee);

        // Store request metadata
        requestIdToCity[requestId] = _city;
        requestIdToRequester[requestId] = msg.sender;
        allRequestIds.push(requestId);

        // Initialize weather report
        weatherReports[requestId] = WeatherReport({
            city: _city,
            temperature: 0,
            description: "",
            timestamp: 0,
            requester: msg.sender,
            fulfilled: false
        });

        totalRequests++;

        emit WeatherRequested(requestId, _city, msg.sender);
    }

    /**
     * @notice Callback function for Chainlink oracle responses
     * @dev Called by the Chainlink oracle with the weather data
     * @param _requestId The ID of the original request
     * @param _temperature The temperature value (multiplied by 100)
     */
    function fulfill(
        bytes32 _requestId,
        int256 _temperature
    ) public recordChainlinkFulfillment(_requestId) {
        string memory city = requestIdToCity[_requestId];
        address requester = requestIdToRequester[_requestId];

        // Determine weather description based on temperature
        string memory description = _getWeatherDescription(_temperature);

        // Update weather report
        weatherReports[_requestId] = WeatherReport({
            city: city,
            temperature: _temperature,
            description: description,
            timestamp: block.timestamp,
            requester: requester,
            fulfilled: true
        });

        totalFulfilled++;

        emit WeatherReported(
            _requestId,
            city,
            _temperature,
            description,
            block.timestamp
        );

        // Clean up temporary storage for gas refund
        delete requestIdToCity[_requestId];
        delete requestIdToRequester[_requestId];
    }

    /**
     * @notice Manually fulfill a weather report (for testing/simulation)
     * @dev Only callable by the contract owner
     * @param _requestId A unique identifier for this report
     * @param _city The city name
     * @param _temperature Temperature value (multiplied by 100)
     * @param _description Weather description string
     */
    function fulfillManually(
        bytes32 _requestId,
        string memory _city,
        int256 _temperature,
        string memory _description
    ) external onlyOwner {
        weatherReports[_requestId] = WeatherReport({
            city: _city,
            temperature: _temperature,
            description: _description,
            timestamp: block.timestamp,
            requester: msg.sender,
            fulfilled: true
        });

        allRequestIds.push(_requestId);
        totalRequests++;
        totalFulfilled++;

        emit WeatherRequested(_requestId, _city, msg.sender);
        emit WeatherReported(
            _requestId,
            _city,
            _temperature,
            _description,
            block.timestamp
        );
    }

    // ============ Admin Functions ============

    /**
     * @notice Updates the Chainlink oracle address
     * @param _oracle New oracle address
     */
    function setOracle(address _oracle) external onlyOwner {
        if (_oracle == address(0)) revert WeatherOracle__ZeroAddress();
        address oldOracle = chainlinkOracleAddress();
        setChainlinkOracle(_oracle);
        emit OracleUpdated(oldOracle, _oracle);
    }

    /**
     * @notice Updates the Chainlink job ID
     * @param _jobId New job ID
     */
    function setJobId(bytes32 _jobId) external onlyOwner {
        if (_jobId == bytes32(0)) revert WeatherOracle__EmptyJobId();
        bytes32 oldJobId = s_jobId;
        s_jobId = _jobId;
        emit JobIdUpdated(oldJobId, _jobId);
    }

    /**
     * @notice Updates the Chainlink fee
     * @param _fee New fee in LINK wei
     */
    function setFee(uint256 _fee) external onlyOwner {
        uint256 oldFee = s_fee;
        s_fee = _fee;
        emit FeeUpdated(oldFee, _fee);
    }

    /**
     * @notice Updates the weather API URL
     * @param _url New weather API base URL
     */
    function setWeatherApiUrl(string memory _url) external onlyOwner {
        weatherApiUrl = _url;
    }

    /**
     * @notice Withdraws LINK tokens from the contract
     * @param _to Address to send the LINK tokens to
     * @param _amount Amount of LINK to withdraw
     */
    function withdrawLink(address _to, uint256 _amount) external onlyOwner {
        if (_to == address(0)) revert WeatherOracle__ZeroAddress();
        LinkTokenInterface link = LinkTokenInterface(chainlinkTokenAddress());
        require(link.transfer(_to, _amount), "Unable to transfer LINK");
        emit FundsWithdrawn(_to, _amount);
    }

    // ============ View Functions ============

    /**
     * @notice Gets the weather report for a specific request ID
     * @param _requestId The request ID to look up
     * @return The WeatherReport struct
     */
    function getWeatherReport(bytes32 _requestId) external view returns (WeatherReport memory) {
        return weatherReports[_requestId];
    }

    /**
     * @notice Gets the total number of requests made
     * @return Total request count
     */
    function getTotalRequests() external view returns (uint256) {
        return totalRequests;
    }

    /**
     * @notice Gets the total number of fulfilled requests
     * @return Total fulfilled count
     */
    function getTotalFulfilled() external view returns (uint256) {
        return totalFulfilled;
    }

    /**
     * @notice Gets all request IDs
     * @return Array of all request IDs
     */
    function getAllRequestIds() external view returns (bytes32[] memory) {
        return allRequestIds;
    }

    /**
     * @notice Gets the current Chainlink job ID
     * @return The job ID
     */
    function getJobId() external view returns (bytes32) {
        return s_jobId;
    }

    /**
     * @notice Gets the current Chainlink fee
     * @return The fee in LINK wei
     */
    function getFee() external view returns (uint256) {
        return s_fee;
    }

    /**
     * @notice Gets the LINK token address
     * @return The LINK token contract address
     */
    function getLinkTokenAddress() external view returns (address) {
        return chainlinkTokenAddress();
    }

    /**
     * @notice Gets the Chainlink oracle address
     * @return The oracle address
     */
    function getOracleAddress() external view returns (address) {
        return chainlinkOracleAddress();
    }

    // ============ Internal Functions ============

    /**
     * @notice Generates a weather description based on temperature
     * @dev used as fallback when API doesn't return description separately
     * @param _temperature Temperature in Celsius * 100
     * @return description A human-readable weather description
     */
    function _getWeatherDescription(int256 _temperature) internal pure returns (string memory description) {
        // Temperature is multiplied by 100 (e.g., 2050 = 20.50°C)
        if (_temperature < -1000) {
            description = "Extremely Cold";
        } else if (_temperature < 0) {
            description = "Freezing";
        } else if (_temperature < 1000) {
            description = "Cold";
        } else if (_temperature < 2000) {
            description = "Cool";
        } else if (_temperature < 2500) {
            description = "Mild";
        } else if (_temperature < 3000) {
            description = "Warm";
        } else if (_temperature < 3500) {
            description = "Hot";
        } else {
            description = "Extremely Hot";
        }
    }

    // ============ Receive ============
    receive() external payable {}
}
