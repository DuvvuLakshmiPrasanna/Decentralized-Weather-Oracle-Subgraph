// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@chainlink/contracts/src/v0.8/ChainlinkClient.sol";

/**
 * @title MockOracle
 * @notice Simulates a Chainlink Oracle for local testing
 * @dev Allows manual fulfillment of Chainlink requests
 */
contract MockOracle {
    uint256 public constant EXPIRY_TIME = 5 minutes;

    LinkTokenInterface internal immutable LINK;

    struct Request {
        address callbackAddr;
        bytes4 callbackFunctionId;
    }

    mapping(bytes32 => Request) private commitments;

    event OracleRequest(
        bytes32 indexed specId,
        address requester,
        bytes32 requestId,
        uint256 payment,
        address callbackAddr,
        bytes4 callbackFunctionId,
        uint256 cancelExpiration,
        uint256 dataVersion,
        bytes data
    );

    event CancelOracleRequest(bytes32 indexed requestId);

    constructor(address _link) {
        LINK = LinkTokenInterface(_link);
    }

    /**
     * @notice Called by LINK.transferAndCall on ChainlinkClient request
     */
    function oracleRequest(
        address _sender,
        uint256 _payment,
        bytes32 _specId,
        address _callbackAddress,
        bytes4 _callbackFunctionId,
        uint256 _nonce,
        uint256 _dataVersion,
        bytes calldata _data
    ) external {
        bytes32 requestId = keccak256(abi.encodePacked(_sender, _nonce));
        require(commitments[requestId].callbackAddr == address(0), "Must use a unique ID");
        
        commitments[requestId] = Request({
            callbackAddr: _callbackAddress,
            callbackFunctionId: _callbackFunctionId
        });

        emit OracleRequest(
            _specId,
            _sender,
            requestId,
            _payment,
            _callbackAddress,
            _callbackFunctionId,
            block.timestamp + EXPIRY_TIME,
            _dataVersion,
            _data
        );
    }

    /**
     * @notice Fulfills a request with an int256 value
     * @param _requestId The request to fulfill
     * @param _data The int256 data to return
     */
    function fulfillOracleRequest(bytes32 _requestId, int256 _data) external returns (bool) {
        Request memory req = commitments[_requestId];
        require(req.callbackAddr != address(0), "Request not found");
        
        delete commitments[_requestId];

        (bool success, ) = req.callbackAddr.call(
            abi.encodeWithSelector(req.callbackFunctionId, _requestId, _data)
        );
        return success;
    }

    /**
     * @notice Check if a request is pending
     */
    function isRequestPending(bytes32 _requestId) external view returns (bool) {
        return commitments[_requestId].callbackAddr != address(0);
    }
}
