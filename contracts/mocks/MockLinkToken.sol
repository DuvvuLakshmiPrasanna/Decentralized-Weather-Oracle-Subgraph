// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockLinkToken
 * @notice A mock LINK token for local testing
 * @dev Implements the minimum interface needed for Chainlink testing
 */
contract MockLinkToken is ERC20 {
    constructor() ERC20("ChainLink Token", "LINK") {
        _mint(msg.sender, 1000000 * 10 ** 18);
    }

    /**
     * @notice Mints tokens to a specified address
     * @param _to Address to mint to
     * @param _amount Amount to mint
     */
    function mint(address _to, uint256 _amount) external {
        _mint(_to, _amount);
    }

    /**
     * @notice ERC-677 transferAndCall
     * @dev Required for Chainlink oracle interaction
     */
    function transferAndCall(
        address _to,
        uint256 _value,
        bytes calldata _data
    ) external returns (bool success) {
        super.transfer(_to, _value);
        
        if (isContract(_to)) {
            contractFallback(_to, _value, _data);
        }
        return true;
    }

    // ============ Internal Functions ============

    function contractFallback(
        address _to,
        uint256 _value,
        bytes calldata _data
    ) private {
        // The ChainlinkClient encodes oracleRequest calldata with SENDER_OVERRIDE=0
        // and AMOUNT_OVERRIDE=0. The real LINK token replaces these via onTokenTransfer.
        // We replicate that by replacing bytes 4..36 (sender) and 36..68 (amount)
        // with the actual msg.sender and _value.
        bytes memory modifiedData = abi.encodePacked(
            _data[:4], // function selector (oracleRequest)
            abi.encode(msg.sender), // replace SENDER_OVERRIDE with actual sender
            abi.encode(_value),     // replace AMOUNT_OVERRIDE with actual value
            _data[68:]              // rest of the calldata unchanged
        );
        (bool success, ) = _to.call(modifiedData);
        require(success, "MockLinkToken: contractFallback failed");
    }

    function isContract(address _addr) private view returns (bool hasCode) {
        uint256 length;
        assembly {
            length := extcodesize(_addr)
        }
        return length > 0;
    }
}
